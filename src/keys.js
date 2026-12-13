import {emptyPad} from './rules.js'
import {clamp,hypot,abs} from './isle.js'
export const keys=[
 {up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD',hold:'KeyE',run:'ShiftLeft',eat:'KeyF',build:'KeyB',remove:'KeyX',rotate:'KeyR',jump:'Space',ping:'KeyQ'},
 {up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',hold:'Enter',run:'ShiftRight',eat:'KeyO',build:'KeyP',remove:'KeyK',rotate:'KeyL',jump:'Slash',ping:'KeyI'}
]
export const caps=[
 {move:'WASD',hold:'E',run:'Shift',eat:'F',build:'B',rotate:'R',remove:'X',jump:'空格',ping:'Q'},
 {move:'方向键',hold:'回车',run:'右 Shift',eat:'O',build:'P',rotate:'L',remove:'K',jump:'/',ping:'I'},
 {move:'左摇杆',hold:'A',run:'RT',eat:'Y',build:'X',rotate:'RB',remove:'LT',jump:'B',ping:'↑'}
]
export class Controls {
 constructor(game){
   this.app=game
   this.held=new Set()
   this.preventHold=[false,false]
   this.build=[null,null]
   this.pads=[emptyPad(),emptyPad()]
   this.touch=[emptyPad(),emptyPad()]
   this.buttons=[[],[]]
   this.gamepad=[false,false]
   this.pointerId={}
   this.holding=false
   this.touchMode=matchMedia('(pointer:coarse)').matches
   window.addEventListener('keydown',e=>this.key(e,true))
   window.addEventListener('keyup',e=>this.key(e,false))
   window.addEventListener('blur',()=>this.clear())
   window.addEventListener('wheel',e=>{
     if(!game.running()||game.screen)return
     game.view.zoom=clamp(game.view.zoom+e.deltaY*.00097,.722,1.416)
   },{passive:true})
   window.addEventListener('pointerdown',e=>this.press(e))
   window.addEventListener('pointermove',e=>this.move(e))
   for(const n of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(n,e=>this.release(e))
   window.addEventListener('contextmenu',e=>{if(game.running()&&!game.screen)e.preventDefault()})
 }
 reset(){
   this.clear()
   this.build=[null,null]
   this.pads=[emptyPad(),emptyPad()]
 }
 clear(){
   this.held.clear()
   this.preventHold=[false,false]
   this.touch=[emptyPad(),emptyPad()]
   this.pointerId={}
   this.holding=false
   this.buttons=[[],[]]
   for(const pad of this.pads)Object.assign(pad,emptyPad())
   document.querySelectorAll('.nub').forEach(n=>n.style.transform='')
 }
 lead(){return this.app.localIndex()}
 owner(i){return this.app.world?.mode==='local'||this.lead()===i}
 layout(i){return this.app.world?.mode==='local'?i:0}
 labels(i){return caps[this.gamepad[i]?2:this.layout(i)]}
 can(i){return this.owner(i)&&this.app.running()&&!this.app.screen&&!this.app.inFinale()&&!this.app.world.players[i].down}
 act(i,cmd){
   if(!this.can(i))return
   this.pads[i].actions.push(typeof cmd==='string'?{type:cmd}:cmd)
 }
 toggleBuild(i){
   if(!this.can(i))return
   this.build[i]=this.build[i]?null:{type:'choose',slot:0,rot:0}
   this.preventHold[i]=true
   this.app.audio.fx('open')
   this.app.ui.invalidate(i)
 }
 choose(i,slot){
   if(!this.can(i))return
   this.build[i]={type:'place',slot,rot:0}
   this.preventHold[i]=true
   this.app.audio.fx('tick')
   this.app.ui.invalidate(i)
 }
 button(i,type){
   if(!this.can(i))return
   const b=this.build[i]
   if(type==='build'){this.toggleBuild(i);return}
   if(type==='cancel'){
     if(b?.type==='place')this.build[i]={...b,type:'choose'}
     else this.build[i]=null
     this.app.ui.invalidate(i)
     return
   }
   if(b?.type==='choose'){
     if(type==='hold'){this.choose(i,b.slot);return}
     const n={left:-1,right:1,up:-3,down:3}[type]
     if(n){
       b.slot=(b.slot+n+6)%6
       this.app.audio.fx('tick')
       this.app.ui.invalidate(i)
     }
     return
   }
   if(b?.type==='place'){
     if(type==='rotate'){b.rot=(b.rot+1)%4;this.app.audio.fx('tick')}
     if(type==='hold'){
       this.act(i,{type:'place',slot:b.slot,rot:b.rot})
       this.preventHold[i]=true
     }
     return
   }
   if(['jump','eat','ping'].includes(type))this.act(i,type)
 }
 key(e,down){
   const game=this.app
   const code=e.code==='NumpadEnter'?'Enter':e.code==='Numpad0'?'Slash':e.code
   if(!down)this.held.delete(code)
   if(e.altKey||e.metaKey||e.ctrlKey)return
   if(down&&code==='Escape'){
     e.preventDefault()
     if(e.repeat)return
     if(game.screen){game.back();return}
     if(!game.running()||game.inFinale())return
     if(this.build.some(Boolean)){
       for(let i=0;i<2;i++)if(this.build[i])this.button(i,'cancel')
     }else game.open('pause')
     return
   }
   if(game.screen){
     if(down&&!e.repeat&&code==='KeyM'&&game.screen==='map')game.back()
     return
   }
   if(!game.running()||game.inFinale())return
   if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Slash','KeyM'].includes(code))e.preventDefault()
   if(!down)return
   if(e.repeat)return
   if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
   this.held.add(code)
   if(code==='KeyM'){game.open('map');return}
   if(code==='KeyH'){game.open('help');return}
   if(code==='Equal'||code==='Minus'){game.view.zoom=clamp(game.view.zoom+(code==='Minus'?.097:-.097),.722,1.416);return}
   const own=this.lead()
   if(code==='Tab'&&game.world.mode==='solo'){
     this.build=[null,null]
     this.pads[own].actions.push({type:'switch'})
     return
   }
   for(let i=0;i<2;i++){
     if(!this.can(i))continue
     let layout=this.layout(i)
     if(!layout&&/^Digit[1-6]$/.test(code)){
       this.choose(i,Number(code.slice(-1))-1)
       continue
     }
     let found=Object.keys(keys[layout]).find(k=>keys[layout][k]===code)
     if(!found&&game.world.mode!=='local'&&['Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)){
       found=Object.keys(keys[1]).find(k=>keys[1][k]===code)
     }
     if(found){
       this.gamepad[i]=false
       this.button(i,found)
       e.preventDefault()
     }
   }
 }
 press(e){
   const g=this.app
   if(!g.running()||g.screen)return
   if(e.pointerType==='touch'&&!this.touchMode){
      this.touchMode=true;g.ui.touch()
   }
   const hit=e.target.closest('[data-hold]')
   if(hit){
     const i=+hit.dataset.i
     if(!this.can(i))return
     const key=hit.dataset.hold
     e.preventDefault()
     hit.setPointerCapture?.(e.pointerId)
     const data={i,key,hit}
     if(key==='stick'){
       const r=hit.getBoundingClientRect()
       Object.assign(data,{x:r.x+r.width/2,y:r.y+r.height/2,max:r.width*.34})
       this.pointerId[e.pointerId]=data;this.move(e)
     }else{
       this.pointerId[e.pointerId]=data
       this.touch[i][key]=true
       this.button(i,key)
     }
   }else if(e.target===g.view.canvas&&e.button===0&&e.pointerType==='mouse'){
     const i=g.world.mode==='local'?(g.view.portrait?+(e.clientY>innerHeight/2):+(e.clientX>innerWidth/2)):this.lead()
     if(!this.can(i)||this.build[i]?.type==='choose')return
     this.pointerId[e.pointerId]={i,key:'hold'}
     this.touch[i].hold=true
     this.button(i,'hold')
   }
 }
 move(e){
   const game=this.app
   if(game.view.menu)game.view.pointer.x=e.clientX/innerWidth-.5
   const data=this.pointerId[e.pointerId]
   if(data?.key!=='stick')return
   const {x,y,max,i,hit}=data
   const dx=e.clientX-x,dz=e.clientY-y,len=Math.max(1,hypot(dx,dz)/max)
   this.touch[i].x=dx/len/max;this.touch[i].z=dz/len/max
   hit.querySelector('.nub').style.transform='translate('+dx/len+'px,'+dz/len+'px)'
 }
 release(e){
   const p=this.pointerId[e.pointerId]
   if(!p)return
   if(p.key==='stick'){
     this.touch[p.i].x=this.touch[p.i].z=0
     p.hit.querySelector('.nub').style.transform=''
   }else this.touch[p.i][p.key]=false
   delete this.pointerId[e.pointerId]
 }
 sample(){
   const g=this.app
   if(!g.world)return this.pads
   const gp=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard')
   for(let i=0;i<2;i++){
     const c=this.pads[i]
     c.x=c.z=0
     c.run=c.hold=c.remove=false
     c.preview=null
     if(!this.can(i)){c.actions=[];continue}
     const layout=this.layout(i)
     const h=keys[layout]
     const key=n=>this.held.has(h[n])||g.world.mode!=='local'&&this.held.has(keys[1][n])&&['up','down','left','right','hold'].includes(n)
     c.x=Number(key('right'))-Number(key('left'))||this.touch[i].x
     c.z=Number(key('down'))-Number(key('up'))||this.touch[i].z
     c.run=key('run')||this.touch[i].run||hypot(this.touch[i].x,this.touch[i].z)>.967
     c.hold=key('hold')||this.touch[i].hold
     c.remove=key('remove')||this.touch[i].remove
     const pad=g.world.mode==='local'&&gp.length===1?(i===1?gp[0]:null):gp[layout]
     if(pad){
       const pressed=n=>!!pad.buttons[n]?.pressed
       const ax=pad.axes[0]||0,az=pad.axes[1]||0
       if(abs(ax)>.18||abs(az)>.18){
         c.x=ax;c.z=az;this.gamepad[i]=true
       }
       const btn=pad.buttons.map(b=>b.pressed)
       const action={0:'hold',1:this.build[i]?'cancel':'jump',2:'build',3:'eat',5:'rotate',12:this.build[i]?'up':'ping',13:'down',14:'left',15:'right'}
       for(let j=0;j<btn.length;j++)if(btn[j]&&!this.buttons[i][j]){
         this.gamepad[i]=true
         if(action[j])this.button(i,action[j])
         if(j===8)g.open('map')
         if(j===9)g.open('pause')
       }
       this.buttons[i]=btn
       c.run||=pressed(7)
       c.hold||=pressed(0)
       c.remove||=pressed(6)
     }else this.buttons[i]=[]
     if(!c.hold)this.preventHold[i]=false
     if(this.preventHold[i])c.hold=false
     if(this.build[i]){
       c.hold=c.remove=false
       if(this.build[i].type==='choose')c.x=c.z=0
       else c.preview={slot:this.build[i].slot,rot:this.build[i].rot}
     }
   }
   return this.pads
 }
}
