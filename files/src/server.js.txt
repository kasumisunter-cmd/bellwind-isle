// Bellwind rooms. Only the game page and a WebSocket endpoint are served.
// No accounts, external relays, asset downloads or permanent network saves.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomBytes,randomInt} from 'node:crypto'
import {spawn} from 'node:child_process'
import {gzipSync} from 'node:zlib'
import {WebSocketServer,WebSocket} from 'ws'
import {newWorld,emptyPad,prepareInput,step} from './rules.js'

const lan=process.argv.includes('--lan')
const openBrowser=process.argv.includes('--open')
const base=typeof __dirname==='string'?__dirname:path.resolve('..')
const port=Number(process.env.PORT||4177)
const bind=lan?'0.0.0.0':'127.0.0.1'
const netAddrs=()=>Object.values(os.networkInterfaces()).flat()
 .filter(a=>!a.internal&&a.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))
 .sort((a,b)=>Number(!a.address.startsWith('192.168.'))-Number(!b.address.startsWith('192.168.')))
 .map(a=>'http://'+a.address+':'+server.address().port)
const page=fs.readFileSync(path.join(base,'index.html'))
const compressed=gzipSync(page,{level:2})
const server=http.createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-cache')
  res.setHeader('X-Frame-Options','SAMEORIGIN')
  const uri=req.url.split('?')[0]
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return}
  const local=req.socket.remoteAddress==='127.0.0.1'
  if(uri==='/host.json'){
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify({local,lan,urls:local&&lan?netAddrs():[],protocol:3}))
    return
  }
  if(uri==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(uri!=='/'&&uri!=='/index.html'){res.writeHead(404);res.end('404');return}
  const gz=/\bgzip\b/.test(req.headers['accept-encoding']||'')
  const payload=gz?compressed:page
  if(gz)res.setHeader('Content-Encoding','gzip')
  res.setHeader('Vary','Accept-Encoding')
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.setHeader('Content-Length',payload.length)
  res.end(req.method==='HEAD'?undefined:payload)
})
const MAX_ROOMS=48
const rooms=new Map()
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function freshCode(){
  let code
  do code=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('')
  while(rooms.has(code))
  return code
}
const sockets=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:3072,clientTracking:true})
server.on('upgrade',(req,sock,head)=>{
  const origin=req.headers.origin
  if(req.url!=='/coast'||sockets.clients.size>141||origin&&origin!=='http://'+req.headers.host&&origin!=='https://'+req.headers.host){
    sock.destroy()
    return
  }
  sockets.handleUpgrade(req,sock,head,client=>sockets.emit('connection',client,req))
})
const send=(w,data)=>{
  if(w&&w.readyState===WebSocket.OPEN&&w.bufferedAmount<192*1024)w.send(typeof data==='string'?data:JSON.stringify(data))
}
const broadcast=(r,data)=>{const json=JSON.stringify(data);for(const w of r.seats)send(w,json)}
function status(r){
  const paired=!!(r.seats[0]&&r.seats[1])
  r.live=paired&&!r.pauses.some(Boolean)
  if(!r.live)r.input=[emptyPad(),emptyPad()]
  if(paired)r.started=true
  broadcast(r,{cmd:'status',paired,live:r.live,started:r.started,pauses:r.pauses,occupied:r.seats.map(Boolean),state:r.state})
}
function quit(ws,voluntary){
  const r=ws.room
  if(!r)return
  const i=ws.seat
  ws.room=null
  if(r.seats[i]!==ws)return
  r.seats[i]=null;r.pauses[i]=false;r.input[i]=emptyPad()
  r.lastSeen=Date.now()
  r.reserve[i]=voluntary?0:Date.now()+75000
  if(voluntary)r.keys[i]=''
  status(r)
  if(!r.seats.some(Boolean)&&!r.keys.some(Boolean))rooms.delete(r.code)
}
const reject=(ws,text)=>send(ws,{cmd:'error',text})
function enter(ws,msg){
  let r,i
  if(msg.cmd==='create'){
    if(rooms.size>=MAX_ROOMS)return reject(ws,'海岛暂时住满了，请稍后再试')
    r={code:freshCode(),state:newWorld('online'),input:[emptyPad(),emptyPad()],seats:[null,null],keys:['',''],reserve:[0,0],lastSeen:Date.now(),started:false,live:false,pauses:[false,false]}
    rooms.set(r.code,r)
    i=msg.slot===1?1:0
  }else{
    r=rooms.get(String(msg.code||'').toUpperCase())
    if(!r)return reject(ws,'没有找到房间，请确认两人打开的是同一个主机地址')
    i=msg.key?r.keys.indexOf(msg.key):-1
    if(i>=0&&r.seats[i]){
      const old=r.seats[i];old.room=null
      old.close(4009,'replaced')
    }
    if(i<0)i=r.seats.findIndex((z,id)=>!z&&Date.now()>=r.reserve[id])
    if(i<0)return reject(ws,r.seats.every(Boolean)?'这座岛已经有两位岛民了':'正在等待原来的伙伴重连，请稍后再试')
  }
  ws.room=r;ws.seat=i
  r.seats[i]=ws;r.reserve[i]=0
  r.keys[i]=randomBytes(20).toString('hex')
  r.input[i]=emptyPad()
  ws.lastInput=Date.now()
  ws.ack=0
  send(ws,{cmd:'welcome',slot:i,key:r.keys[i],code:r.code})
  status(r)
}
sockets.on('connection',ws=>{
  ws.isAlive=true
  ws.on('pong',()=>{ws.isAlive=true})
  ws.on('close',()=>quit(ws,false))
  ws.on('error',()=>quit(ws,false))
  let next=0,count=0
  ws.on('message',(buf,isBinary)=>{
    const now=Date.now()
    if(now>next){next=now+1000;count=0}
    if(isBinary||++count>105){ws.close(4001);return}
    let msg
    try{msg=JSON.parse(buf.toString())}catch{return}
    if(!msg||typeof msg!=='object'||Array.isArray(msg))return
    if(msg.cmd==='ping'){send(ws,{cmd:'pong',when:Number(msg.when)});return}
    const r=ws.room,i=ws.seat
    if(!r){
      if(msg.cmd==='create'||msg.cmd==='join')enter(ws,msg)
      return
    }
    if(msg.cmd==='leave'){quit(ws,true);ws.close();return}
    if(msg.cmd==='pause'){
      r.pauses[i]=!!msg.value
      status(r)
      return
    }
    if(!r.live||msg.cmd!=='pad')return
    const pad=prepareInput(msg)
    pad.actions=r.input[i].actions.concat(pad.actions).slice(0,8)
    r.input[i]=pad
    ws.ack=Number.isSafeInteger(msg.seq)?msg.seq:0
    ws.lastInput=now
  })
})
let tick=0
const rate=30
setInterval(()=>{
 const now=Date.now()
 tick++
 for(const r of rooms.values()){
   if(!r.seats.some(Boolean)&&now-r.lastSeen>10*60*1000){rooms.delete(r.code);continue}
   if(!r.live)continue
   for(let j=0;j<2;j++)if(now-r.seats[j].lastInput>465)r.input[j]=emptyPad()
   step(r.state,r.input,1/rate)
   r.input[0].actions=[];r.input[1].actions=[]
   if(tick%2===0)broadcast(r,{cmd:'state',ack:r.seats.map(w=>w.ack),state:r.state})
 }
},1000/rate)
setInterval(()=>{
 for(const w of sockets.clients){
   if(!w.isAlive)w.terminate()
   else{w.isAlive=false;w.ping()}
 }
},15000)
let attempt=0
server.on('error',e=>{
 if(e.code==='EADDRINUSE'&&!process.env.PORT&&attempt<9){server.listen(port+(++attempt),bind);return}
 console.error('启动失败',e.message);process.exit(1)
})
server.listen(port,bind,()=>{
 const here='http://127.0.0.1:'+server.address().port
 console.log('\n  风铃屿  /  BELLWIND ISLE\n')
 console.log('  本机打开   '+here)
 if(lan)for(const u of netAddrs())console.log('  伙伴打开   '+u)
 console.log('\n  选择“双人联机”建立房间，再将邀请链接发给伙伴。')
 console.log('  游戏期间请保留此窗口，退出按 Ctrl+C。\n')
 if(openBrowser&&process.platform==='win32'){
   const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',here],{detached:true,stdio:'ignore',windowsHide:true})
   browser.on('error',()=>console.log('  请在浏览器打开上面的本机地址。'))
   browser.unref()
 }
})

