// All music and effects are synthesized locally. No streamed audio.
const hz=n=>440*2**((n-69)/12)
export class Sound{
 constructor(prefs){
   this.prefs=prefs
   this.step=0;this.next=0;this.lastFoot=0;this.lastWork=0
 }
 unlock(){
   if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
   if(!window.AudioContext)return
   try{
     const c=this.ctx=new AudioContext()
     this.bus=c.createGain()
     this.bus.gain.value=.47
     const soft=c.createDynamicsCompressor()
     soft.threshold.value=-17;soft.ratio.value=3.8
     this.bus.connect(soft).connect(c.destination)
     this.tune=c.createGain();this.tune.connect(this.bus)
     this.fxBus=c.createGain();this.fxBus.connect(this.bus)
     const delay=c.createDelay(.51)
     delay.delayTime.value=.314
     const echo=c.createGain()
     echo.gain.value=.159
     this.tune.connect(delay).connect(echo).connect(this.bus)
     const b=c.createBuffer(1,c.sampleRate*5,c.sampleRate)
     const chan=b.getChannelData(0)
     let old=0
     for(let i=0;i<chan.length;i++){
       old=(old+.097*(Math.random()*2-1))*.974
       chan[i]=old*.76
     }
     this.noise=b
     const src=c.createBufferSource()
     src.buffer=b;src.loop=true
     const filt=c.createBiquadFilter()
     filt.type='lowpass';filt.frequency.value=1020
     this.wind=c.createGain()
     this.wind.gain.value=.087
     src.connect(filt).connect(this.wind).connect(this.fxBus)
     src.start()
     this.level()
   }catch{this.ctx=null}
 }
 level(){
   if(!this.ctx)return
   const now=this.ctx.currentTime
   this.tune.gain.setTargetAtTime(this.prefs.sound&&this.prefs.music?.572:0,now,.032)
   this.fxBus.gain.setTargetAtTime(this.prefs.sound&&this.prefs.effects?1:0,now,.032)
 }
 note(n,offset=0,life=.27,loud=.125,kind='sine',music=false,slide=0){
   if(!this.ctx)return
   const c=this.ctx,start=c.currentTime+offset
   const o=c.createOscillator(),vol=c.createGain()
   o.type=kind;o.frequency.value=hz(n)
   if(slide)o.frequency.exponentialRampToValueAtTime(hz(n+slide),start+life)
   vol.gain.setValueAtTime(.0003,start)
   vol.gain.exponentialRampToValueAtTime(loud,start+.011)
   vol.gain.exponentialRampToValueAtTime(.00024,start+life)
   o.connect(vol).connect(music?this.tune:this.fxBus)
   o.start(start);o.stop(start+life+.02)
 }
 rustle(n=.08,loud=.12,freq=1406){
   if(!this.ctx)return
   const c=this.ctx,src=c.createBufferSource(),vol=c.createGain(),low=c.createBiquadFilter()
   src.buffer=this.noise
   low.type='highpass';low.frequency.value=freq
   const start=c.currentTime
   vol.gain.setValueAtTime(loud,start);vol.gain.exponentialRampToValueAtTime(.0001,start+n)
   src.connect(low).connect(vol).connect(this.fxBus)
   src.start(start,Math.random()*2);src.stop(start+n+.016)
 }
 fx(type){
   if(!this.prefs.sound||!this.prefs.effects||!this.ctx)return
   const ring=(seq,d=.084,life=.479,vol=.138)=>seq.forEach((n,i)=>this.note(n,i*d,life,vol))
   switch(type){
    case 'open':ring([69,76],.056,.23);break
    case 'close':ring([72,65],.042,.18);break
    case 'tick':this.note(79,0,.094,.084);break
    case 'eat':this.rustle(.191,.82,690);ring([60,67,72],.074,.2);break
    case 'jump':this.note(58,0,.169,.12,'sine',false,13);break
    case 'loot':ring([74,81,86],.083,.58);this.rustle(.31,.64,818);break
    case 'place':case 'bridge':this.rustle(.391,.97,360);this.note(41,0,.228,.24,'triangle',false,-6);ring([60,67,72,76],.086,.641);break
    case 'signal':case 'chime':case 'victory':ring([62,69,74,78,81,83,81,86],.173,1.77,.154);ring([50,57,66,69,74],.278,2.494,.088);break
    case 'danger':case 'notice':this.note(52,0,.244,.106,'triangle',false,-6);break
    case 'remove':this.rustle(.329,.954,462);ring([67,62,55]);break
    case 'phase':case 'revive':ring([69,74,78,81],.139,.877);break
    case 'wave':ring([84,81,86],.079,.286);break
    case 'rest':case 'fuel':ring([69,74],.199,.728);break
   }
 }
 update(w,menu,dark){
   if(!this.ctx||this.ctx.state!=='running'||!this.prefs.sound)return
   const t=this.ctx.currentTime
   this.wind.gain.value=(menu?.084:.032)+.024*Math.sin(t*1.073)
   if(this.prefs.effects&&w&&!menu){
     if(w.players.some(p=>p.moving>.21&&p.jump<=0)&&t>this.lastFoot){
       this.rustle(.089,.449,920)
       this.note(39+Math.random()*6,0,.11,.056,'triangle',false,-5)
       this.lastFoot=t+(w.players.some(p=>p.run)?.188:.248)
     }
     const act=w.players.find(p=>p.work)
     if(act&&t>this.lastWork){
       this.rustle(.178,.72,511)
       this.note(act.work==='tree'?48:66,0,.145,.103,'triangle',false,-12)
       if(act.work==='quartz')this.note(90,0,.421,.059)
       this.lastWork=t+.376
     }
   }
   if(t<this.next-.057||!this.prefs.music)return
   const beat=dark?.371:.313
   const offset=Math.max(0,this.next-t)
   const part=Math.floor(this.step/8)%8,i=this.step%8
   const set=dark?[[47,54,59,62],[43,50,59,62],[40,47,55,59],[45,52,57,61]]:[[50,57,66,69],[45,52,64,69],[47,54,62,66],[43,50,59,62],[50,57,62,66],[42,49,57,61],[43,50,59,62],[45,52,61,64]]
   const chord=set[part%set.length]
   if(i%2===0)this.note(chord[[0,2,1,3][i/2]],offset,i?1.134:1.654,i?.052:.118,'triangle',true)
   const melody=[[74,0,78,81,0,0,83,81],[76,0,73,0,0,0,69,0],[71,0,74,78,0,76,74,0],[71,0,0,0,0,0,0,0],[69,74,0,78,76,0,74,0],[73,0,69,0,0,0,0,0],[71,74,78,0,79,0,78,74],[76,0,0,0,0,0,0,0]]
   const key=melody[part][i]
   if(key&&(!dark||i%2===0)){
     this.note(key-(dark?12:0),offset,1.18,.091,'sine',true)
     this.note(key+12-(dark?12:0),offset,.521,.024,'sine',true)
   }
   this.next=Math.max(t,this.next)+beat
   this.step=(this.step+1)%128
   if(this.step===0)this.next+=beat*4
 }
}
