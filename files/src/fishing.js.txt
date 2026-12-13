import * as T from 'three'
import {sin,cos,clamp,mix,smooth,PI,TAU,castSpot,ease} from './isle.js'

const up=new T.Vector3(0,1,0),tip=new T.Vector3(),lineDir=new T.Vector3()
// A flexible line is three instances of the unit cord authored in Blender.
// Its ends follow the tip of the moving rod and a physical point on the sea.
function segment(mesh,a,b){
  mesh.position.copy(a)
  lineDir.subVectors(b,a)
  mesh.scale.y=lineDir.length()
  mesh.quaternion.setFromUnitVectors(up,lineDir.normalize())
}
export class Tackle {
  constructor(field,i){
    this.f=field
    this.i=i
    const add=name=>{
      const o=field.v.clone(name,false)
      o.visible=false
      field.area.add(o)
      return o
    }
    this.cord=[add('Fishline'),add('Fishline'),add('Fishline')]
    this.cord.forEach(o=>o.material=field.v.glowMat)
    this.bob=add('Bobber')
    this.arc=add('Fish')
    this.ring=add('Halo')
    this.ring.material=new T.MeshBasicMaterial({color:0xd5ffff,transparent:true,opacity:.717,depthWrite:false})
    this.source=new T.Vector3()
    this.from=new T.Vector3()
    this.pt1=new T.Vector3()
    this.pt2=new T.Vector3()
    this.end=new T.Vector3()
    this.reset()
  }
  reset(){
    this.age=9
    this.pan=0
    this.cast=false
    this.arc.visible=this.bob.visible=this.ring.visible=false
    this.cord.forEach(o=>o.visible=false)
  }
  catch(e){
    const spot=castSpot(e)
    if(this.cast)this.source.copy(this.bob.position)
    else this.source.set(spot.x,.072,spot.z)
    const {x,z}=this.source
    this.age=0
    this.arc.visible=true
    for(let j=0;j<18;j++){
      const a=TAU*j/18,d=.31+Math.random()*.82
      this.f.effects.push({x,y:.105,z,vx:sin(a)*d,vz:cos(a)*d,vy:1.311+Math.random()*2.23,g:9.8,size:.027+Math.random()*.041,life:.683,t:0,color:j%2?'#c7f9ff':'#ffffff'})
    }
  }
  draw(p,k,t,dt){
    const casting=p.work==='fish'
    const running=this.age<1.075
    this.pan=mix(this.pan,casting||running?1:0,ease(casting?4.5:3.74,dt))
    this.arc.visible=running
    if(this.cast!==casting){
      this.cast=casting
      this.bob.visible=casting
      this.cord.forEach(o=>o.visible=casting)
    }
    this.ring.visible=casting||this.age<.74
    if(casting){
      const cast=smooth(0,.166,p.progress),bob=this.bob,spot=castSpot(p)
      k.tools.Rod.localToWorld(tip.set(0,1.475,.461))
      const x=spot.x+.049*cos(t*2.5+this.i)
      const z=spot.z+.059*sin(t*2.4)
      const y=.033+.022*sin(x*1.28+z*.91+t*1.77)+.018*cos(z*2.9-t*1.1)-.062*smooth(.797,.924,p.progress)*Math.abs(sin(t*15))
      bob.position.set(mix(tip.x,x,cast),mix(tip.y,y,cast)+.878*sin(PI*cast),mix(tip.z,z,cast))
      bob.rotation.z=.173*sin(t*2.916)
      this.end.copy(bob.position);this.end.y+=.18
      const sag=.141*cast
      const a=this.pt1.lerpVectors(tip,this.end,1/3),b=this.pt2.lerpVectors(tip,this.end,2/3)
      a.y-=sag;b.y-=sag
      segment(this.cord[0],tip,a)
      segment(this.cord[1],a,b)
      segment(this.cord[2],b,this.end)
      const phase=p.progress<.166?0:((p.progress-.166)*3.567)%1
      this.ring.position.set(x,.049,z)
      this.ring.scale.setScalar(.131+phase*.419)
      this.ring.material.opacity=cast*(1-phase)*.936
    }
    if(running){
      const f=clamp(this.age/1.075,0,1),u=smooth(0,1,f)
      const m=this.arc
      m.position.lerpVectors(this.source,k.a.position,u)
      m.position.x+=.459*sin(f*PI)*(p.i?1:-1)
      m.position.y+=1.031*u+2.154*sin(f*PI)
      m.rotation.set(.076*sin(t*24),1.471+.231*sin(t*17),.721*cos(PI*f))
      m.scale.setScalar(1.187*(1-smooth(.751,1,f)))
      if(!casting){
        this.ring.position.copy(this.source);this.ring.position.y=.057
        this.ring.scale.setScalar(.224+.651*this.age)
        this.ring.material.opacity=.784*(1-smooth(.041,.737,this.age))
      }
      this.age+=dt
    }
  }
}

