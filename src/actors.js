import * as T from 'three'
import {aura} from './light.js'
import {sin,cos,PI,TAU,max,min,abs,mix,turn,ease,smooth} from './isle.js'
// Local pivots are baked into the Blender character hierarchies.
// Locomotion blends into work cycles, a rare ear flick, breathing and companion gestures.
export class Keeper {
  constructor(models,materials,index){
    this.index=index
    this.a=new T.Group()
    this.figure=models[index?'Toffee':'Mikan'].clone()
    this.a.add(this.figure)
    this.part={}
    this.figure.traverse(o=>{
      if(o.isMesh){
        o.material=materials.hero
        o.castShadow=o.receiveShadow=true
        this.part[o.name.slice(3)]=o
        o.userData.rest=o.position.clone()
      }
    })
    this.shadow=aura(models.Veil.geometry,'#3e2326',.565)
    this.shadow.scale.set(.68,1,.454)
    this.shadow.position.y=.024
    this.a.add(this.shadow)
    this.tools={}
    for(const n of ['Mallet','Basket','Rod']){
      const m=models[n].clone()
      m.material=materials.hero
      m.castShadow=true
      m.visible=false
      m.position.set(-.099,-.341,.157)
      m.rotation.x=1.359
      if(n==='Basket'){
        m.position.y-=.139;m.position.z+=.125;m.rotation.x=-.24
      }else if(n==='Rod')m.rotation.x=1.281
      this.part.ArmL.add(m)
      this.tools[n]=m
    }
    this.progress=0
    this.speed=0
    this.action=0
    this.first=true
    this.wave=0
    this.bounce=0
    this.animBias=index?4.471:.35
    this.pos=new T.Vector3()
  }
  teleport(x,y,z,a=0,s=.78){
    this.a.position.set(x,y,z)
    this.a.rotation.y=a
    this.a.scale.setScalar(s)
    this.pos.copy(this.a.position)
    this.first=false
  }
  animate(t,dt,state,postcard=false){
    const {a,figure,part:p,index:i}=this
    const q=t+this.animBias
    const v=i?1:-1
    const waveTime=(t+(i?3.8:.1))%9.6
    const hello=postcard?smooth(.071,.57,waveTime)*(1-smooth(1.634,2.24,waveTime)):this.wave
    const moving=state?.moving||0
    const w=state?.work
    this.action=mix(this.action,w?1:0,ease(18,dt))
    const work=this.action
    this.speed=mix(this.speed,moving,ease(13,dt))
    const speed=this.speed
    this.progress+=dt*(state?.run?17.9:13.24)*min(speed*1.78,1)
    const step=this.progress
    const airborne=max(0,state?.jump||0)
    const breath=sin(q*2.57)
    const hit=w==='fish'?.45+.04*cos(q*3):.5-.5*cos(t*TAU*2.67)
    const toss=this.bounce
    this.bounce=max(0,this.bounce-dt*2.78)
    const down=state?.down>0
    for(const [k,tool] of Object.entries(this.tools))tool.visible=!!w&&(k==='Basket'?['berry','garden','meal'].includes(w):k==='Rod'?w==='fish':!['berry','garden','fish','meal','rest','nap','signal','revive'].includes(w))
    this.wave=max(0,this.wave-dt*.81)
    const s=toss>0?sin(toss*PI)*.12:0
    figure.position.y=abs(cos(step))*.079*speed+airborne/.78+s
    figure.rotation.z=mix(figure.rotation.z,down?-.394:sin(step)*.041*speed+sin(q*1.767)*.017+v*hello*.031,ease(14,dt))
    figure.rotation.x=mix(figure.rotation.x,down?.323:.121*speed+hit*.135*work,ease(14,dt))
    this.shadow.scale.set(.703-airborne*.168,1,.454-airborne*.098)
    this.shadow.material.uniforms.opacity.value=.589-.228*airborne
    p.Coat.scale.y=1+breath*.022-.042*speed*cos(step*2)
    p.Coat.rotation.y=.098*sin(step)*speed
    const look=postcard?smooth(2.5,3.481,waveTime)*(1-smooth(4.21,5.251,waveTime)):.063*speed
    p.Head.position.y=p.Head.userData.rest.y+.023*breath+.017*sin(step*2-.53)*speed-.184*Number(down)
    p.Head.rotation.set((postcard?-.073:-.153)+.037*sin(q*2.923)+.039*speed*cos(step*2)+.128*hit*work+(down?.435:0),.079*cos(q*1.535)-v*look*.314+.058*speed*sin(step),.049*sin(q*1.988)+v*.062*hello+.078*look)
    const blink=(q+1.26)%4.17
    const blinkY=down?.06:1-.944*max(0,1-abs(blink-2.361)/.104)
    for(const side of ['L','R']){
      const sign=side==='L'?-1:1
      const leg=p['Leg'+side],arm=p['Arm'+side]
      p['Eye'+side].scale.y=blinkY
      const beat=sin(step)*sign
      const flick=.168*max(0,sin(2.017*q+sign)-.894)*9
      p['Ear'+side].rotation.z=sign*(.039*sin(q*3)+flick+(.018+.078*i)*cos(step*2)*speed)
      p['Ear'+side].rotation.x=.036*sin(q*2.5)+i*speed*.21*cos(step)
      const air=smooth(.017,.32,airborne)
      leg.rotation.x=mix(beat*.742*speed,sign*.597,air)
      leg.position.y=leg.userData.rest.y+(1-abs(beat))*.039*speed
      const wave=sign===v?hello:0
      arm.rotation.z=sign*(.026+.039*sin(3*q)-.06*work+wave*(1.926+.275*sin(16*q))+.743*air)
      arm.rotation.x=.594*speed*beat-.071+.044*cos(q*2.7)-.628*wave
      if(sign<0){
        arm.rotation.x-=work*(w==='fish'?.67:1.678-.981*hit)
        if(w==='fish'){
          arm.rotation.y=.11
          arm.rotation.x+=.047*sin(q*4.624)-.45*(1-smooth(.018,.139,state.progress))-.173*smooth(.888,1,state.progress)
        }
        else arm.rotation.y=0
      }else arm.rotation.x-=work*.403
    }
    p.Tail.rotation.y=(i?.569:.322)*sin(q*(i?5.881:2.706))+.284*speed*cos(step+.108)
    p.Tail.rotation.z=.083*sin(q*3.5+.141)
    if(!postcard&&state){
      const target=state.a||0
      a.rotation.y+=turn(a.rotation.y,target)*ease(21,dt)
    }
  }
}
export function bird(models,mat){
  const bird=models.Gull.clone()
  bird.material=mat
  for(const dir of [-1,1]){
    const wing=models.Pinion.clone()
    wing.material=mat
    wing.scale.x=dir
    wing.position.x=dir*.062
    bird.add(wing)
  }
  return bird
}
