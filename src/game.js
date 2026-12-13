import {View,loadModels} from './view.js'
import {portraits} from './portraits.js'
import {step,newWorld,emptyPad,plans} from './rules.js'
import {names,clamp} from './isle.js'
import {HUD} from './hud.js'
import {Controls} from './keys.js'
import {Sound} from './sound.js'
import {Link,isFile,roomParam,validRoom} from './link.js'
import {mainMenu} from './menu.js'
import {page} from './book.js'
import {icon} from './ink.js'
const find=id=>document.getElementById(id)
const get=(key,fallback=null)=>{
 try{return JSON.parse(localStorage.getItem('bw.v3.'+key))??fallback}catch{return fallback}
}
const store=(key,data)=>{
 try{localStorage.setItem('bw.v3.'+key,JSON.stringify(data));return true}catch{return false}
}
const validSave=s=>s&&s.version===3&&s.players?.length===2&&s.bag&&s.gone&&s.camp&&Number.isFinite(s.time)&&Array.isArray(s.builds)&&s.builds.every(b=>plans[b.slot]?.id===b.name)
const roomPages=['room','peer','reconnect','connecting','wait','failed']
export class Game{
 constructor(models){
   this.prefs={music:true,effects:true,sound:true,quality:2,motion:true,zoom:1,...get('options',{})}
   this.view=new View(find('scene'),models)
   this.audio=new Sound(this.prefs)
   this.pics=portraits(this.view)
   this.ui=new HUD(this)
   this.world=null
   this.acc=0;this.serial=0;this.frame=0;this.lastSave=0
   this.mode='menu'
   this.prefer=0
   this.ctrl=new Controls(this)
   this.link=new Link((what,data)=>this.network(what,data))
   this.modal=find('overlay')
   this.screen=''
   this.stack=[]
   this.ownPause=false
   this.initialized=false
   this.lastFrame=performance.now()
   this.pendingCode=roomParam()
   if(!validRoom(this.pendingCode))this.pendingCode=''
   this.frozen=false
   this.applyOptions()
   this.bind()
   this.home()
   if(this.pendingCode&&!isFile)this.open('online')
 }
 running(){return !!this.world&&!this.view.menu}
 inFinale(){return this.world?.won&&this.world.time-this.world.winTime<7.25}
 localIndex(){return this.mode==='online'?this.link.slot:this.world?.lead||0}
 applyOptions(){
   const v=this.view,p=this.prefs
   v.quality=[.681,.854,1][p.quality]||1
   v.zoom=p.zoom
   v.motion=p.motion&&p.quality>0?1:0
   v.r.shadowMap.enabled=p.quality!==0
   v.size()
   this.audio.level()
   store('options',p)
 }
 bind(){
   window.addEventListener('resize',()=>this.view.size())
   window.addEventListener('pointerdown',()=>this.audio.unlock(),{capture:true})
   window.addEventListener('keydown',()=>this.audio.unlock(),{capture:true})
   window.addEventListener('pagehide',()=>{this.save();this.ctrl.clear()})
   document.addEventListener('visibilitychange',()=>{
     if(document.hidden){
       this.save()
       this.ctrl.clear()
       if(this.mode==='online')this.link.pad(emptyPad(),performance.now()+1000)
       if(this.audio.ctx?.state==='running')this.audio.ctx.suspend().catch(()=>{})
     }else{
       this.lastFrame=performance.now()
       if(this.audio.ctx?.state==='suspended')this.audio.ctx.resume().catch(()=>{})
     }
   })
   document.addEventListener('fullscreenchange',()=>{if(this.screen==='settings')this.paintDialog()})
   document.addEventListener('click',e=>{
     const b=e.target.closest('button[data-a]')
     if(!b||b.disabled)return
     if(['join','go-url'].includes(b.dataset.a))return
     b.blur()
     this.click(b)
   })
   document.addEventListener('submit',e=>{
     e.preventDefault()
     if(e.target.id==='join-form')this.join()
     if(e.target.id==='invite-form')this.openAddress()
   })
   this.modal.addEventListener('pointerdown',e=>{if(e.target===this.modal)this.back()})
   this.modal.addEventListener('input',e=>{
     if(e.target.id==='room'){
       const code=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5)
       e.target.value=code;this.pendingCode=code
     }
   })
 }
 click(b){
   const d=b.dataset,a=d.a,i=d.i===undefined?this.localIndex():Number(d.i)
   if(a!=='sound')this.audio.fx(a==='back'?'close':'tick')
   switch(a){
     case 'solo':case 'local':this.pick(a);break
     case 'continue':this.begin(this.saved);break
     case 'fresh':this.open('fresh');break
     case 'new':this.begin(newWorld(this.pendingMode));break
     case 'settings':case 'help':case 'pause':case 'map':case 'online':case 'invite':this.open(a);break
     case 'back':this.back();break
     case 'rescue':this.resume();this.ctrl.act(this.localIndex(),'rescue');break
     case 'ask-leave':if(this.mode==='online')this.open(a);else this.leave();break
     case 'leave':this.leave();break
     case 'role':this.prefer=i;this.paintDialog();break
     case 'create':this.connect('create');break
     case 'try-again':this.home();this.open('online');break
     case 'copy':this.copy(+d.index);break
     case 'build':case 'rotate':case 'jump':case 'eat':case 'ping':this.ctrl.button(i,a);break
     case 'recipe':this.ctrl.choose(i,+d.slot);break
     case 'confirm':this.ctrl.button(i,'hold');break
     case 'swap':this.ctrl.act(i,'switch');break
     case 'sound':
       this.prefs.sound=!this.prefs.sound
       if(this.prefs.sound&&!this.prefs.music&&!this.prefs.effects)this.prefs.effects=true
       b.innerHTML=icon(this.prefs.sound?'volume':'mute')
       this.applyOptions();this.audio.fx('tick')
       break
     case 'quality':this.prefs.quality=+d.index;this.applyOptions();this.paintDialog();break
     case 'zoom':this.prefs.zoom=[.82,1,1.239][+d.index];this.applyOptions();this.paintDialog();break
     case 'option':{
       this.prefs[d.key]=!this.prefs[d.key]
       if(d.key!=='motion')this.prefs.sound=this.prefs.music||this.prefs.effects
       this.applyOptions();this.paintDialog();break
     }
     case 'full':{
       const action=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
       action?.catch(()=>{})
       break
     }
   }
 }
 home(){
   this.mode='menu'
   this.world=null
   this.ctrl.reset()
   this.view.cover()
   this.screen='';this.stack=[];this.ownPause=false
   this.modal.replaceChildren();this.ui.root.inert=false
   this.ui.root.innerHTML=mainMenu(this.prefs.sound)
   this.completeAt=null
   this.initialized=false
 }
 leave(){
   this.save()
   this.link.close()
   this.pendingCode=''
   if(!isFile&&location.search)history.replaceState(null,'',location.pathname)
   this.home()
 }
 pick(mode){
   this.pendingMode=mode
   const data=get(mode)
   if(validSave(data)&&data.mode===mode){this.saved=data;this.open('save')}
   else this.begin(newWorld(mode))
 }
 begin(s){
   this.world=s
   this.mode=s.mode
   this.screen='';this.stack=[];this.ownPause=false
   this.modal.replaceChildren();this.ui.root.inert=false
   this.ctrl.reset()
   this.view.start(s)
   this.ui.mount(s)
   this.serial=s.serial
   this.initialized=true
   if(this.inFinale())this.completeAt=s.winTime+7.25
   this.acc=0
   this.lastFrame=performance.now()
   this.audio.fx('open')
   this.save()
 }
 save(){
   if(!this.running()||this.mode==='online')return
   if(!store(this.mode,this.world)&&!this.noSave){
     this.ui.announce('浏览器未允许本地存档')
     this.noSave=true
   }
   this.lastSave=performance.now()
 }
 paintDialog(){
   const el=this.modal
   el.innerHTML=this.screen?page(this,this.screen):''
   this.ui.root.inert=!!this.screen
   if(!this.screen&&this.view.menu){
     const b=this.ui.root.querySelector('[data-a="sound"]')
     if(b)b.innerHTML=icon(this.prefs.sound?'volume':'mute')
   }
 }
 open(screen,reset=false){
   if(!reset&&screen===this.screen)return
   if(reset)this.stack=[]
   else if(this.screen)this.stack.push(this.screen)
   this.screen=screen
   if(this.mode==='online'&&this.link.data?.paired&&!this.ownPause&&!roomPages.includes(screen)&&!this.link.data.pauses[1-this.link.slot]){
     this.ownPause=true;this.link.pause(true)
   }
   if(this.running())this.save()
   this.ctrl.clear()
   this.paintDialog()
 }
 back(){
   if(['wait','peer','room','reconnect'].includes(this.screen))return
   if(['failed','connecting'].includes(this.screen)){this.leave();return}
   if(this.stack.length){
     this.screen=this.stack.pop();this.paintDialog()
   }else this.resume()
 }
 resume(){
   this.screen='';this.stack=[];this.ctrl.clear()
   if(this.ownPause){this.ownPause=false;this.link.pause(false)}
   this.paintDialog()
   this.lastFrame=performance.now()
 }
 error(text){
   const el=this.modal.querySelector('.form-error')
   if(el)el.textContent=text
 }
 join(){
   const code=find('room').value.trim().toUpperCase()
   if(!validRoom(code)){this.error('请输入五位房间码，例如 R7K3B');return}
   this.pendingCode=code
   this.connect('join')
 }
 openAddress(){
   try{
     const url=new URL(find('addr').value)
     if(!['http:','https:'].includes(url.protocol)||!validRoom((url.searchParams.get('room')||'').toUpperCase())||url.username||url.password)throw Error()
     location.assign(url.toString())
   }catch{this.error('请粘贴伙伴复制的完整邀请链接')}
 }
 connect(mode){
   this.open('connecting',true)
   this.link.open(mode,this.pendingCode,this.prefer)
 }
 async copy(i){
   const field=this.modal.querySelectorAll('input')[i]
   if(!field)return
   field.focus();field.select()
   const msg=find('copy-message')
   try{
     if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(field.value)
     else if(!document.execCommand('copy'))throw Error()
     msg.textContent='已复制邀请链接'
   }catch{msg.textContent='链接已选中，按 Ctrl+C 复制'}
 }
 network(type,m){
   const l=this.link
   if(type==='error'){
     this.failure=m
     this.mode='menu'
     this.world=null
     this.view.cover()
     this.ui.root.innerHTML=mainMenu(this.prefs.sound)
     this.open('failed',true)
     return
   }
   if(type==='reconnect'){this.ownPause=false;this.open('reconnect',true);return}
   if(type==='welcome'){
     this.pendingCode=m.code
     if(!isFile)history.replaceState(null,'','?room='+m.code)
     return
   }
   if(type==='status'){
     if(!m.started){
       if(this.screen!=='room')this.open('room',true)
       return
     }
     if(!this.initialized)this.begin(m.state)
     this.world=m.state
     if(!m.paired){
       this.ownPause=false
       if(m.pauses[l.slot])l.pause(false)
       if(this.screen!=='peer')this.open('peer',true)
     }else if(!m.live){
       if(this.completeAt&&m.state.won&&m.state.time>=this.completeAt-.09){this.victory()}
       else if(!this.ownPause&&!m.pauses[l.slot])this.open('wait',true)
     }else if(roomPages.includes(this.screen)||this.stack.includes('peer'))this.resume()
     return
   }
   if(type==='state'){
     this.world=m.state
     if(this.running())this.process()
   }
 }
 process(){
   const s=this.world
   for(const e of s.events){
     if(e.id<=this.serial)continue
     this.serial=e.id
     this.audio.fx(e.type)
     this.view.play.event(s,e)
     if(e.type==='place')this.ctrl.build[e.i]=null
     if(e.type==='guide'&&(this.mode!=='online'||e.i===this.link.slot)&&!this.screen)this.open('map')
     if(e.type==='victory'){this.completeAt=s.winTime+7.25;this.save()}
     if(e.type==='wave'&&this.mode==='solo'&&this.ui.lead!==s.lead)this.ui.mount(s)
     if(e.type!=='jump')this.ui.event(e)
   }
 }
 victory(){
   this.completeAt=null
   if(this.mode==='online'&&!this.ownPause){this.ownPause=true;this.link.pause(true)}
   this.open('victory',true)
 }
 tick(time){
   const dt=clamp((time-this.lastFrame)/1000,.0001,.104)
   this.lastFrame=time
   this.frame++
   let s=this.world
   if(this.running()){
     if(!this.screen){
       const pads=this.ctrl.sample()
       if(this.mode==='online')this.link.pad(pads[this.link.slot],time)
       else{
         this.acc+=dt
         while(this.acc>=1/60&&!this.screen){
           step(s,pads,1/60)
           this.acc-=1/60
           pads[0].actions.length=0;pads[1].actions.length=0
           this.process()
         }
         if(time-this.lastSave>6000)this.save()
       }
       if(this.completeAt&&s.time>=this.completeAt)this.victory()
     }
     s=this.world
   }
   if(s)for(const p of s.players)if(p.down)this.ctrl.build[p.i]=null
   const showing=this.mode==='online'?s.players.map(p=>p.i===this.link.slot?this.ctrl.build[p.i]:p.preview):this.ctrl.build
   this.view.draw(dt,s,s?.mode!=='solo',showing)
   if(s)this.ui.update(s)
   this.audio.update(s,this.view.menu,this.view.weather.day<.36)
 }
}
export async function init(){
 const models=await loadModels()
 const game=new Game(models)
 if(__DEV__){
   window.app=game;window.eye=game.view
   window.go=(mode='solo')=>game.begin(newWorld(mode))
   window.stats=()=>[game.frame,game.view.r.info.render.calls,game.view.r.info.render.triangles]
 }
 const tick=t=>{
   game.tick(t)
   requestAnimationFrame(tick)
 }
 tick(performance.now())
 find('boot').remove()
 window.ready=true
}
