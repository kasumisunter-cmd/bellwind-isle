// Clients send intentions only. Positions, harvests, costs, time and win
// conditions all come from the same host simulation. Reconnects reuse a seat.
export const isFile=location.protocol==='file:'
export const roomParam=()=>new URL(location.href).searchParams.get('room')?.trim().toUpperCase().slice(0,5)||''
export const validRoom=code=>/^[A-HJ-NP-Z2-9]{5}$/.test(code)
export class Link{
  constructor(emit){
    this.emit=emit;this.state=null;this.ws=null;this.ping=0
    this.joined=false;this.live=false;this.stopping=false
    this.slot=0;this.code='';this.key='';this.retry=0
    this.seq=0;this.last=0;this.heartbeat=0;this.data=null
    this.host={urls:[],lan:false}
    if(!isFile)fetch('/host.json',{cache:'no-cache'}).then(r=>r.json()).then(j=>{this.host=j}).catch(()=>{})
  }
  invite(i=0){
    const u=new URL(this.host.urls?.[i]||location.origin)
    u.searchParams.set('room',this.code)
    return u.toString()
  }
  send(data){
    if(this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify(data))
  }
  open(mode,code='',slot=0){
    this.close()
    this.stopping=false;this.slot=slot;this.code=code;this.retry=0;this.key=''
    if(mode==='join')try{this.key=sessionStorage.getItem('bw.seat.'+code)||''}catch{}
    this.connect(mode)
  }
  connect(mode){
    const addr=new URL('/coast',location.href)
    addr.protocol=location.protocol==='https:'?'wss:':'ws:'
    const w=this.ws=new WebSocket(addr)
    const stale=()=>this.ws!==w||this.stopping
    let welcomed=false
    clearTimeout(this.timeout)
    this.timeout=setTimeout(()=>{if(!stale()&&!welcomed)w.close()},7800)
    w.onopen=()=>{if(!stale())this.send({cmd:mode,slot:this.slot,code:this.code,key:this.key})}
    w.onerror=()=>{}
    w.onmessage=ev=>{
      if(stale())return
      const msg=JSON.parse(ev.data)
      switch(msg.cmd){
      case 'error':
        this.close();this.emit('error',msg.text)
        break
      case 'welcome':
        welcomed=true;this.retry=0;this.joined=true;this.slot=msg.slot;this.key=msg.key;this.code=msg.code
        this.last=0;this.heartbeat=0;this.seq=0
        try{sessionStorage.setItem('bw.seat.'+this.code,this.key)}catch{}
        this.emit('welcome',msg)
        break
      case 'status':
        this.state=msg.state;this.live=msg.live;this.data=msg
        this.emit('status',msg)
        break
      case 'state':
        this.state=msg.state
        this.emit('state',msg)
        break
      case 'pong':
        this.ping=Math.max(1,Math.round(performance.now()-msg.when))
      }
    }
    w.onclose=e=>{
      if(stale())return
      this.live=false
      clearTimeout(this.timeout)
      if(!this.joined||!this.key||e.code===4009||this.retry>=13){
        this.close()
        this.emit('error',e.code===4009?'这个席位已在另一个窗口连接':'无法连接到房间。请检查主机窗口与网络。')
        return
      }
      this.emit('reconnect',++this.retry)
      this.timeout=setTimeout(()=>this.connect('join'),Math.min(4300,700*this.retry))
    }
  }
  pad(input,now){
    if(!this.live||this.ws?.readyState!==WebSocket.OPEN)return
    if(now-this.heartbeat>2310){this.heartbeat=now;this.send({cmd:'ping',when:now})}
    const signature=[input.x,input.z,+input.run,+input.hold,+input.remove,input.preview?.slot,input.preview?.rot].join('/')
    if(!input.actions.length&&now-this.last<(signature===this.signature?67:13))return
    this.send({cmd:'pad',...input,seq:++this.seq})
    this.last=now;this.signature=signature
    input.actions.length=0
  }
  pause(value){if(this.joined)this.send({cmd:'pause',value})}
  close(){
    this.stopping=true
    clearTimeout(this.timeout)
    if(this.ws){
      if(this.joined)this.send({cmd:'leave'})
      this.ws.close()
    }
    this.ws=null;this.joined=false;this.live=false;this.data=null
  }
}
