import {props,items,named,earth,level,onBridge,onPier,dist,angle,turn,PI,TAU,clamp,mix,smooth,max,min,abs,hypot,cos,sin,round,floor,names,castSpot} from './isle.js'
export const RES=['wood','stone','food','crystal']
export const words={wood:'木材',stone:'石料',food:'食物',crystal:'月晶'}
export const plans=[
 {id:'Hearth',label:'营火',desc:'夜里取暖，煮热汤',cost:{wood:4,stone:3},r:.81},
 {id:'Tent',label:'帐篷',desc:'休息回血，设置归宿',cost:{wood:6,stone:2},r:1.34},
 {id:'Plot',label:'菜圃',desc:'每 45 秒长出胡萝卜',cost:{wood:3,stone:1},r:1.04},
 {id:'Lamp',label:'风灯',desc:'照亮营地和归途',cost:{wood:2,crystal:1},r:.41},
 {id:'Fence',label:'木栅栏',desc:'围出自己的小院',cost:{wood:1},r:.87},
 {id:'Cottage',label:'风铃小屋',desc:'在家中恢复生命与温度',cost:{wood:12,stone:8,crystal:2},r:2.147}
]
export const BRIDGE={wood:8,stone:5}
export const LIGHT={crystal:4,wood:3}
export const gather={
 tree:{time:1.08,yield:{wood:4},verb:'采木',label:'树木',rest:108},
 rock:{time:1.16,yield:{stone:3},verb:'采石',label:'岩石',rest:89},
 berry:{time:.576,yield:{food:3},verb:'摘浆果',label:'浆果',rest:54},
 quartz:{time:1.48,yield:{crystal:2,stone:1},verb:'采月晶',label:'月晶矿',rest:142}
}
export const bill=c=>Object.entries(c).map(([k,v])=>words[k]+' ×'+v).join('  ')
export const missing=(s,c)=>Object.keys(c).filter(k=>s.bag[k]<c[k])
export const shortfall=(s,c)=>missing(s,c).map(k=>words[k]+' ×'+(c[k]-s.bag[k])).join('、')
export const afford=(s,c)=>!missing(s,c).length
export const DAY=312
export function clock(s){
  const total=s.time*24/DAY+9
  const hour=total%24,night=hour>=19||hour<6.45
  const day=floor(total/24)+1
  return {hour,day,night,text:[floor(hour),floor(hour%1*60)].map(i=>String(i).padStart(2,'0')).join(':')}
}
export function mission(s){
  if(!s.camp.fire){
    const ready=afford(s,plans[0].cost)
    return {step:1,title:'生起第一堆营火',hint:ready?'打开建造手册，选择营火':'靠近树木和岩石，长按采集',cost:plans[0].cost,ready}
  }
  if(!s.camp.home){
    return {step:2,title:'搭起过夜的帐篷',hint:afford(s,plans[1].cost)?'选择帐篷，在平整的草地落脚':'收集木材和石料',cost:plans[1].cost,ready:afford(s,plans[1].cost)}
  }
  if(!s.bridge){
    return {step:3,title:'修好北岸的断桥',hint:'沿小路向北走，在彩旗旁修桥',cost:BRIDGE,point:named.bridge}
  }
  if(s.won)return {step:5,title:'灯塔已亮，尽情建造',hint:'种菜、钓鱼，建一座风铃小屋'}
  return {step:4,title:'重新点亮灯塔',hint:s.bag.crystal<4?'开采蓝色月晶矿，地图可查看位置':s.mode==='solo'?'过桥后，在灯塔门前点灯':'一起到灯塔门前，二人同时长按',point:named.beacon,cost:LIGHT}
}
const player=i=>({
  i,x:i?1.254:-1.313,z:i?4.12:4.597,a:i?-.272:.274,moving:0,run:false,hp:100,food:88,heat:100,
  jump:0,vy:0,down:0,work:'',progress:0,target:'',wait:0,notice:0,ping:0,call:0,rest:0,starve:false,chill:false,hot:0
})
export function newWorld(mode='solo'){
  return {version:3,mode,lead:0,players:mode==='solo'?[{...player(0),x:-.876,z:4.577},{...player(1),x:.935,z:4.38}]:[{...player(0),x:-3.154,z:3.445},{...player(1),x:2.441,z:4.13}],bag:{wood:0,stone:0,food:2,crystal:0},gone:{},builds:[],
    nextId:1,bridge:false,won:false,winTime:0,time:0,camp:{fire:false,home:false},serial:0,events:[],counts:{picked:0,built:0,fished:0,revived:0},guide:0}
}
export const emptyPad=()=>({x:0,z:0,hold:false,remove:false,run:false,actions:[],preview:null})
export function prepareInput(d={}){
  const safe=v=>Number.isFinite(v)?clamp(v,-1,1):0
  const actions=[]
  if(Array.isArray(d?.actions)){
    for(const a of d.actions.slice(0,5)){
      if(!a||!['eat','jump','place','ping','switch','rescue','wave'].includes(a.type))continue
      actions.push({type:a.type,slot:Number.isInteger(a.slot)&&plans[a.slot]?a.slot:0,rot:Number.isInteger(a.rot)?(a.rot&3):0})
    }
  }
  const draft=d?.preview
  const preview=Number.isInteger(draft?.slot)&&plans[draft.slot]?
    {type:'place',slot:draft.slot,rot:Number.isInteger(draft.rot)?draft.rot&3:0}:null
  return {x:safe(d?.x),z:safe(d?.z),hold:!!d?.hold,remove:!!d?.remove,run:!!d?.run,actions,preview}
}
function post(s,p,type,text,pos=p,more={}){
  const e={id:++s.serial,i:p.i,type,text,t:s.time,x:pos.x,z:pos.z,...more}
  s.events.push(e)
  if(s.events.length>12)s.events.shift()
}
function tip(s,p,text){
  if(p.notice<=s.time){post(s,p,'notice',text);p.notice=s.time+1.42}
}
function reward(s,v,k=1){
  for(const [n,nr] of Object.entries(v))s.bag[n]=min(999,s.bag[n]+nr*k)
}
function restore(s,p,qty,hunger,heat){
  p.hp=min(100,p.hp+qty)
  p.food=min(100,p.food+hunger)
  p.heat=min(100,p.heat+heat)
}
export function projected(s,p,slot,rot){
  const plan=plans[slot]
  const length=plan.r+1.19
  const x=round((p.x+sin(p.a)*length)*4)/4
  const z=round((p.z+cos(p.a)*length)*4)/4
  const y=earth(x,z)
  const result={x,z,y,yaw:rot*PI/2,name:plan.id,r:plan.r}
  result.error=siteError(s,result)||(!afford(s,plan.cost)?'还差'+shortfall(s,plan.cost):'')
  return result
}
function siteError(s,b){
  if(s.builds.length>=52)return '营地已满，可以先拆除旧建筑'
  if(b.y<.203||onPier(b.x,b.z)||onBridge(b.x,b.z))return '离水面太近了'
  for(let i=0;i<10;i++){
    const a=TAU*i/10
    const y=earth(b.x+sin(a)*b.r,b.z+cos(a)*b.r)
    if(y<.155||abs(y-b.y)>.304)return '换一片平地试试'
  }
  if(s.players.some(p=>dist(b,p)<b.r+.366))return '请把位置让出来'
  if(s.builds.some(o=>dist(b,o)<b.r+o.r+.083))return '和其他建筑太近了'
  for(const t of items){
    if(s.gone[t.id])continue
    if(dist(b,t)<b.r+max(t.r,t.kind==='bridge'?1.824:.184)+.178)return '附近有树木、石块或建筑'
  }
  if(abs(b.x)<2.312+b.r&&b.z<-10.857&&b.z>-24.7)return '请留出过桥的路'
  return ''
}
export function walkable(s,x,z,body=.303,skip=null){
  if(onPier(x,z))return true
  if(s.bridge&&onBridge(x,z))return true
  if(earth(x,z)<.127)return false
  if(!s.bridge&&abs(x)<1.47&&z<-13.297&&z>-20.04)return false
  for(const t of items){
    if(!t.r||t===skip||abs(t.x-x)>t.r+body)continue
    const radius=t.r+body
    if((t.x-x)**2+(t.z-z)**2<radius*radius&&(!s.gone[t.id]||t.kind==='tree'&&hypot(t.x-x,t.z-z)<body+.193))return false
  }
  for(const b of s.builds){
    if(b===skip)continue
    if(b.name==='Fence'){
      const dx=abs(x-b.x),dz=abs(z-b.z)
      if(abs(sin(b.yaw))>.5?dx<.11+body&&dz<.91+body:dz<.11+body&&dx<.91+body)return false
    }else if(hypot(b.x-x,b.z-z)<b.r+body-.059)return false
  }
  return true
}
export function move(s,p,control,dt) {
  let x=control.x,z=control.z
  const len=hypot(x,z)
  p.run=control.run&&p.food>8&&len>.11
  if(len<.105){p.moving=0;return}
  p.a=Math.atan2(x,z)
  x/=len;z/=len
  const pace=p.run?5.874:p.food<3?2.598:3.845
  const d=pace*dt*min(1,len)
  const prevX=p.x,prevZ=p.z
  if(walkable(s,p.x+x*d,p.z+z*d)){p.x+=x*d;p.z+=z*d}
  else {
    if(abs(x*d)>.0001&&walkable(s,p.x+x*d,p.z))p.x+=x*d
    if(abs(z*d)>.0001&&walkable(s,p.x,p.z+z*d))p.z+=z*d
    if(p.x===prevX&&p.z===prevZ)for(const a of [.587,-.587,.994,-.994,1.304,-1.304]){
      const nx=p.x+sin(p.a+a)*d*.774,nz=p.z+cos(p.a+a)*d*.774
      if(walkable(s,nx,nz)){p.x=nx;p.z=nz;break}
    }
  }
  p.moving=min(1,hypot(p.x-prevX,p.z-prevZ)/(dt*3.21))
}
function resetWork(p){p.work='';p.progress=0;p.target=''}
function dispatch(s,p,cmd){
  if(cmd.type==='rescue'){
    if(p.down>0)return
    locate(s,p);post(s,p,'wave','回到了营地');return
  }
  if(cmd.type==='switch'&&s.mode==='solo'){
    if(!s.players[1-s.lead].down){s.lead=1-s.lead;resetWork(p);post(s,s.players[s.lead],'wave','换 '+names[s.lead]+' 带路')}
    return
  }
  if(p.down>0)return
  if(cmd.type==='eat'){
    if(!s.bag.food){tip(s,p,'找红莓丛，或去南岸钓鱼');return}
    if(p.food>96&&p.hp>96){tip(s,p,'已经吃饱啦');return}
    s.bag.food--
    restore(s,p,12,32,3)
    post(s,p,'eat','饱腹 +32')
  }else if(cmd.type==='jump'){
    if(p.jump===0){p.vy=4.672;p.jump=.002;resetWork(p);post(s,p,'jump','')}
  }else if(cmd.type==='ping'||cmd.type==='wave'){
    if(p.call>s.time)return
    p.call=s.time+1.12;p.ping=s.time+5.87
    post(s,p,'wave',names[p.i]+' 正在招手')
  }else if(cmd.type==='place'){
    const plan=plans[cmd.slot]
    const b=projected(s,p,cmd.slot,cmd.rot)
    if(b.error){tip(s,p,b.error);return}
    delete b.error
    reward(s,plan.cost,-1)
    b.id='b'+s.nextId++
    b.slot=cmd.slot;b.at=s.time
    if(b.name==='Hearth'){b.until=s.time+186;s.camp.fire=true}
    if(b.name==='Plot')b.until=s.time+45
    if(['Tent','Cottage'].includes(b.name))s.camp.home=true
    s.builds.push(b);s.counts.built++
    post(s,p,'place','建好了'+plan.label,b,{bid:b.id})
    p.wait=s.time+.24
    resetWork(p)
  }
}
export const within=(p,t)=>dist(p,t)-t.r
function details(s,p,t,remove){
  if(t.kind&&gather[t.kind]){
    const spec=gather[t.kind]
    return {type:t.kind,verb:spec.verb,duration:spec.time,loot:spec.yield}
  }
  if(t.kind==='guide')return {type:'guide',verb:'查看海岛地图',duration:.28}
  if(t.kind==='bridge'){
    if(s.bridge)return null
    const lock=!s.camp.fire||!s.camp.home
    return {type:'bridge',verb:'修复木桥',duration:2.127,cost:BRIDGE,error:lock?'先建好营火和住处':null}
  }
  if(t.kind==='beacon'){
    if(s.won)return {type:'signal',verb:'敲响风铃',duration:.754}
    return {type:'beacon',verb:'点亮灯塔',duration:2.012,cost:LIGHT}
  }
  if(t.kind==='pier')return {type:'fish',verb:'海钓',duration:2.568,loot:{food:3}}
  if(t.slot===undefined)return null
  if(remove)return {type:'remove',verb:'拆除'+plans[t.slot].label,duration:1.19}
  if(t.name==='Tent'||t.name==='Cottage'){
    return {type:'rest',verb:'休息回血',duration:1.264,error:p.hp>98&&p.heat>92?'精神很好，去探险吧':null}
  }
  if(t.name==='Plot'){
    const left=t.until-s.time
    return {type:'garden',verb:left>0?'胡萝卜 · '+Math.ceil(left)+' 秒':'收获胡萝卜',duration:.644,loot:{food:5},error:left>0?'再晒一会儿太阳':null}
  }
  if(t.name==='Hearth'){
    if(t.until-s.time<31)return {type:'fuel',verb:'添柴续火',duration:.62,cost:{wood:1}}
    return {type:'meal',verb:'煮一碗热汤',duration:.928,cost:{food:1},error:p.hp>=99&&p.food>=96&&p.heat>=96?'已经暖暖饱饱啦':null}
  }
  return null
}
export function target(s,p,remove=false){
  if(p.down>0)return null
  const friend=s.players[1-p.i]
  if(!remove&&friend.down>0&&dist(p,friend)<2.2){
    return {id:'help'+friend.i,obj:friend,type:'revive',verb:'扶起'+names[friend.i],duration:1.172}
  }
  if(!remove&&onPier(p.x,p.z)&&p.z>18.1){
    const t=named.pier
    return {...details(s,p,t),obj:t,id:'dock'}
  }
  let best=999,answer=null
  function consider(t){
    if(t.kind==='pier'||s.gone[t.id]||abs(t.x-p.x)>4.6)return
    const d=within(p,t)
    if(d>(['bridge','beacon'].includes(t.kind)?2.35:1.636))return
    const facing=1-cos(turn(p.a,angle(p,t)))
    const rank=d+.489*facing-(p.target===(remove?'x:':'a:')+t.id?1.35:0)
    if(rank>=best)return
    const info=details(s,p,t,remove)
    if(!info)return
    best=rank
    const error=info.error||((info.cost&&!afford(s,info.cost))?'还差'+shortfall(s,info.cost):'')
    answer={...info,error,id:(remove?'x:':'a:')+t.id,obj:t}
  }
  if(!remove)for(const t of items)consider(t)
  for(const b of s.builds)consider(b)
  return answer
}
function locate(s,p){
  const home=[...s.builds].reverse().find(b=>b.name==='Tent'||b.name==='Cottage')
  const x=home?.x??0,z=home?.z??4.33
  let found=false
  for(let k=0;k<18&&!found;k++)for(let j=0;j<12;j++){
    const d=(home?.r||0)+1.198+k*.509
    const a=j*PI/6+(p.i?1:-1)*.647
    if(!walkable(s,x+sin(a)*d,z+cos(a)*d))continue
    p.x=x+sin(a)*d;p.z=z+cos(a)*d
    found=true;break
  }
  p.a=0;p.jump=p.vy=0;p.moving=0;p.run=false;p.ping=0
  resetWork(p)
}
function survive(s,p,dt,night,auto){
  if(p.down>0){
    p.down=max(0,p.down-dt)
    if(p.down===0){
      p.food=56;p.heat=76;p.hp=72;locate(s,p)
      post(s,p,'revive','已在营地醒来')
    }
    return
  }
  let warm=false,safe=false
  for(const b of s.builds){
    const d=dist(b,p)
    if((b.name==='Hearth'&&b.until>s.time&&d<4.38)||(b.name==='Cottage'&&d<4.858))warm=true
    if((b.name==='Tent'&&d<2.743)||(b.name==='Cottage'&&d<4.858))safe=true
  }
  p.hot=warm?2:safe?1:0
  const exertion=p.run?.223:p.moving?.038:p.work?.086:0
  p.food=max(0,p.food-dt*(.224+exertion)*(auto?.434:1))
  p.heat=clamp(p.heat+dt*(warm?9.18:safe?4.64:night?-.994:2.69),0,100)
  if(!auto&&p.food<23&&!p.starve){post(s,p,'danger','饿了，吃点东西吧');p.starve=true}
  if(p.food>28)p.starve=false
  if(!auto&&p.heat<38&&!p.chill){post(s,p,'danger','快回营火旁取暖');p.chill=true}
  if(p.heat>44)p.chill=false
  const harm=(p.food<=0?1.323:0)+(p.heat<27?1.684:0)
  p.hp=clamp(p.hp+dt*(harm?-harm:safe?2.449:warm?.917:p.food>74?.189:0),0,100)
  if(!p.hp){
    p.down=14.999;p.moving=0;p.vy=p.jump=0;p.run=false
    resetWork(p)
    post(s,p,'danger',names[p.i]+' 需要帮助！靠近后长按互动')
  }
}
function aiPad(s,dt){
  const i=1-s.lead,ai=s.players[i],lead=s.players[s.lead]
  const d=dist(ai,lead)
  if(ai.down>0)return emptyPad()
  if(lead.down&&d<=2.03)return {...emptyPad(),hold:true}
  if(ai.food<12&&s.bag.food>1)dispatch(s,ai,{type:'eat'})
  const stop=lead.down?1.16:1.846
  if(d<stop){
    ai.stuck=0
    if(d>.49&&lead.moving)ai.a=lead.a
    return emptyPad()
  }
  if(!ai.moving&&d>2.324)ai.stuck=(ai.stuck||0)+dt
  else ai.stuck=0
  if(d>6.182||ai.stuck>1.3){
    for(let j=0;j<13;j++){
      const a=lead.a+PI+j*.497,x=lead.x+sin(a)*1.431,z=lead.z+cos(a)*1.431
      if(walkable(s,x,z)){
        ai.x=x;ai.z=z;ai.a=lead.a;ai.stuck=0
        return emptyPad()
      }
    }
  }
  const a=angle(ai,lead)
  return {...emptyPad(),x:sin(a),z:cos(a),run:d>3.153||lead.run}
}
function finish(s,p,task){
  const {type,obj:t,loot,cost}=task
  if(cost&&!afford(s,cost)){tip(s,p,'还差'+shortfall(s,cost));return false}
  if(gather[type]&&s.gone[t.id])return false
  if(t.slot!==undefined&&!s.builds.includes(t))return false
  if(type==='garden'&&t.until>s.time||type==='fuel'&&t.until>s.time+31||type==='bridge'&&s.bridge||type==='beacon'&&s.won)return false
  if(cost)reward(s,cost,-1)
  if(loot){
    const got={...loot}
    if(type==='tree'&&t.name==='Orchard')got.food=1
    reward(s,got)
    if(type==='fish')s.counts.fished++
    if(gather[type]){
      s.gone[t.id]=s.time+gather[type].rest
      s.counts.picked++
    }
    if(type==='garden')t.until=s.time+45
    post(s,p,'loot',type==='fish'?'钓到了银鳍鱼':'',type==='fish'?p:t,{loot:got,fish:type==='fish'})
  }else if(type==='remove'){
    const plan=plans[t.slot]
    reward(s,plan.cost)
    s.builds=s.builds.filter(o=>o!==t)
    if(!s.bridge){
      s.camp.fire=s.builds.some(b=>b.name==='Hearth')
      s.camp.home=s.builds.some(b=>b.name==='Tent'||b.name==='Cottage')
    }
    post(s,p,'remove','拆除完成，已返还材料',t)
  }else if(type==='bridge'){
    s.bridge=true
    post(s,p,'bridge','木桥修好了！沿桥去灯塔',t)
  }else if(type==='beacon'){
    s.won=true;s.winTime=s.time
    post(s,p,'victory','风铃重响，灯塔亮了',t)
  }else if(type==='signal'){
    post(s,p,'chime','海风送来一声铃响',t)
  }else if(type==='guide'){
    post(s,p,'guide','')
  }else if(type==='revive'){
    if(t.down<=0)return false
    t.down=0;restore(s,t,64,43,62);s.counts.revived++
    post(s,t,'revive',names[p.i]+' 扶起了'+names[t.i])
  }else if(type==='meal'){
    restore(s,p,34,58,42)
    post(s,p,'eat','热汤 · 饱腹 +58')
  }else if(type==='fuel'){
    t.until=max(s.time,t.until)+134
    post(s,p,'fuel','添柴 · 火光更旺了',t)
  }else if(type==='rest'){
    restore(s,p,72,0,96);post(s,p,'rest','好好休息了一会儿')
  }
  return true
}
function canWork(p,c){
  return !p.down&&p.jump<=0&&(c.hold||c.remove)&&!p.latch
}
// All modes use one authoritative simulation. Simultaneous interactions are
// resolved in one fixed tick, with a second cost/ownership check at commit.
export function step(s,pads,dt){
  const wasNight=clock(s).night
  s.time+=dt
  if(s.won&&s.time-s.winTime<7.25){
    for(const p of s.players){p.moving=0;p.run=false;p.vy=p.jump=0;resetWork(p);p.a=p.i?-.232:.243}
    return
  }
  const now=clock(s)
  if(wasNight!==now.night)post(s,s.players[s.lead],'phase',now.night?'夜幕降临 · 到营火旁取暖':'天亮啦 · 新的一天')
  for(const id in s.gone){
    if(s.gone[id]>s.time)continue
    const [,x,z,,,,r]=props[id]
    if(s.players.some(p=>hypot(p.x-x,p.z-z)<r+.481)||s.builds.some(b=>hypot(b.x-x,b.z-z)<b.r+r+.178))s.gone[id]=s.time+2
    else delete s.gone[id]
  }
  const controls=[pads[0]||emptyPad(),pads[1]||emptyPad()]
  if(s.mode==='solo')controls[1-s.lead]=aiPad(s,dt)
  for(let i=0;i<2;i++){
    const p=s.players[i],c=controls[i]
    if(!c.hold&&!c.remove)p.latch=false
    survive(s,p,dt,now.night,s.mode==='solo'&&i!==s.lead)
    p.preview=!p.down&&p.wait<=s.time?c.preview||null:null
    if(p.down>0)continue
    if(!c.hold&&!c.remove||!p.work)move(s,p,c,dt)
    else {p.moving=0;p.run=false}
    if(p.jump>0){
      p.vy-=dt*13.4;p.jump=max(0,p.jump+p.vy*dt)
      if(!p.jump)p.vy=0
    }
    for(const cmd of c.actions||[])dispatch(s,p,cmd)
    if(p.wait>s.time)p.preview=null
  }
  const tasks=s.players.map((p,i)=>canWork(p,controls[i])&&p.wait<=s.time?target(s,p,controls[i].remove):null)
  const both=tasks[0]&&tasks[0].id===tasks[1]?.id
  for(let i=0;i<2;i++){
    const task=tasks[i],p=s.players[i]
    if(!task){resetWork(p);continue}
    if(task.error){tip(s,p,task.error);resetWork(p);continue}
    if(p.target!==task.id){p.progress=0;p.target=task.id}
    p.work=task.type
    p.a=angle(p,task.type==='fish'?castSpot(p):task.obj)
    p.moving=0
    if(task.type==='beacon'&&!both&&s.mode!=='solo'){
      p.progress=0;tip(s,p,'等伙伴也在灯塔前长按互动')
      continue
    }
    const assist=both&&(gather[task.type]||task.type==='bridge')
    p.progress+=dt*(assist?1.72:1)/task.duration
    if(p.progress>=1){
      const success=finish(s,p,task)
      p.wait=s.time+.192;p.latch=true;resetWork(p)
      if(success&&both&&(assist||['beacon','garden','remove','fuel','signal'].includes(task.type))){
        const friend=s.players[1-i]
        friend.latch=true;resetWork(friend)
        tasks[1-i]=null
      }
    }
  }
}
