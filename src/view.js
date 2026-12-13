import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Weather,aura} from './light.js'
import {Field} from './field.js'
import {Lens} from './lens.js'
import {Keeper,bird} from './actors.js'
import {PI,TAU,sin,cos,abs,hypot,min,max,clamp,smooth,rand,mix,ease,earth,level,title,props,items} from './isle.js'

const vec=(...a)=>new T.Vector3(...a)
const tmp=vec(),tempMatrix=new T.Object3D()
const trees=new Set(['Fir','Orchard','Laurel','Cedar','Maple','Coconut'])
const flora=new Set(['Raspberry','Hedge','Aster','Buttercup','Daisy','Poppy','Reed','Grass','Tuft','Sorrel'])
const structures=new Set(['Lamp','Beacon','Cottage','Hearth','Tent','Wharf','Bridge','Carrots'])
const lightNames=new Set(['LensLit','Kindle','Sparks'])
const skipShadow=new Set(['Gravel','Tuft','Reed','Grass','Specks','Starfish','Shell','Step','Sorrel','FarIsle','Cloud','Island','Promontory'])
const shadowSize={Fir:1.41,Cedar:1.33,Orchard:1.81,Laurel:1.813,Maple:1.687,Coconut:1,Stone:1.15,Granite:1.161,MoonQuartz:1.201,Stump:.63,Tent:1.877,Plot:1.39,Cottage:3.181,Hearth:1.07,Lamp:.51,Guidepost:.541,Beacon:2.78,Cask:.63,Hedge:.99,Raspberry:.99,Crate:.632,Bluff:1.71}
const kind=name=>trees.has(name)?'canopy':flora.has(name)?'flora':structures.has(name)?'house':['Promontory','Island'].includes(name)?'land':name==='Windsock'?'flag':'solid'
export async function loadModels(){
  let buf
  const encoded=document.getElementById('cargo')
  if(encoded){
    const chars=atob(encoded.textContent.trim())
    const bytes=new Uint8Array(chars.length)
    for(let i=0;i<chars.length;i++)bytes[i]=chars.charCodeAt(i)
    const unzip=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    buf=await new Response(unzip).arrayBuffer()
    encoded.remove()
  }else{
    const res=await fetch('assets/island.glb')
    if(!res.ok)throw Error('模型文件暂时不可用')
    buf=await res.arrayBuffer()
  }
  const {scene}=await new GLTFLoader().parseAsync(buf,'')
  const models=Object.fromEntries(scene.children.map(o=>[o.name,o]))
  for(const o of scene.children){
    o.traverse(n=>{if(n.geometry)n.geometry.computeBoundingSphere()})
  }
  return models
}
export class View {
  constructor(canvas,models){
    this.canvas=canvas
    this.m=models
    const r=this.r=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:true})
    r.setClearColor(0x8fd6e3,1)
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFShadowMap
    r.shadowMap.autoUpdate=false
    r.autoClear=false
    r.info.autoReset=false
    this.scene=new T.Scene()
    this.lens=new Lens(r,models)
    this.weather=new Weather(this.scene,models)
    this.mat=this.weather.mats
    this.keepers=[0,1].map(i=>new Keeper(models,this.mat,i))
    this.cameras=[0,1].map(()=>new T.PerspectiveCamera(34,1,.055,145))
    this.focus=[vec(),vec()]
    this.glowMat=new T.MeshBasicMaterial({vertexColors:true,color:0xfff6e1})
    this.goldMat=new T.MeshBasicMaterial({color:0xffed95})
    this.nightMat=new T.MeshBasicMaterial({color:0xfffbce})
    this.shadows=aura(models.Veil.geometry,'#492823',.386).material
    this.quality=1
    this.zoom=1
    this.t=0
    this.camShake=0
    this.curtain=0
    this.pointer={x:0,y:0}
    this.motion=1
    this.size()
    this.fillSky()
    this.cover()
  }
  size(){
    const w=this.w=innerWidth,h=this.h=innerHeight
    this.r.setPixelRatio(min(devicePixelRatio,1.75,Math.sqrt(3136000/(w*h)))*this.quality)
    this.r.setSize(w,h,false)
    this.portrait=w/h<.948
  }
  clone(n,cast=true){
    const o=this.m[n].clone()
    o.material=lightNames.has(n)?this.glowMat:this.mat[kind(n)]
    o.castShadow=cast&&!skipShadow.has(n)
    o.receiveShadow=n!=='FarIsle'
    return o
  }
  shadow(scale,x,y,z,group){
    const s=new T.Mesh(this.m.Veil.geometry,this.shadows)
    s.scale.set(scale,1,scale*.883);s.position.set(x,y+.032,z)
    group.add(s)
    return s
  }
  field(data,group,menu){
    const byName={},blobs=[]
    data.forEach(([name,x,z,y,angle,s],i)=>{
      if(!menu&&(props[i][7]||name==='Dory'||name==='Float'))return
      if(menu&&['Windsock','Dory','LensLit'].includes(name)){
        const o=this.clone(name)
        o.scale.setScalar(s);o.position.set(x,y,z);o.rotation.y=angle
        if(name==='Dory')this.boats.push([o,y])
        group.add(o)
        return
      }
      if(!byName[name])byName[name]=[]
      byName[name].push([x,y,z,angle,s])
      if(shadowSize[name])blobs.push([x,y+.029,z,angle,s*shadowSize[name]])
    })
    for(const [name,ls] of Object.entries(byName)){
      const m=new T.InstancedMesh(this.m[name].geometry,this.mat[kind(name)],ls.length)
      m.name='Field_'+name
      m.castShadow=!skipShadow.has(name)
      m.receiveShadow=name!=='FarIsle'
      this.stamp(m,ls)
      group.add(m)
    }
    if(blobs.length){
      const m=new T.InstancedMesh(this.m.Veil.geometry,this.shadows,blobs.length)
      this.stamp(m,blobs,true)
      group.add(m)
    }
  }
  stamp(m,list,flat=false){
    list.forEach(([x,y,z,a,s],i)=>{
      tempMatrix.position.set(x,y,z);tempMatrix.rotation.set(0,a,0)
      tempMatrix.scale.set(s,flat?1:s,flat?s*.89:s)
      tempMatrix.updateMatrix()
      m.setMatrixAt(i,tempMatrix.matrix)
    })
    m.instanceMatrix.needsUpdate=true
    m.computeBoundingSphere()
  }
  fillSky(){
    const g=rand(5963)
    this.clouds=[];this.birds=[];this.bugs=[]
    for(let i=0;i<30;i++){
      const m=this.clone('Cloud',false)
      const skyMat=new T.MeshBasicMaterial({vertexColors:true,fog:false})
      m.material=skyMat
      const x=g()*128-64,z=-31-g()*38
      m.position.set(x,3.183+g()*13.62,z)
      m.scale.setScalar(g()*1.143+.52)
      this.clouds.push([m,x,g()*.135+.032])
      this.scene.add(m)
    }
    for(let i=0;i<10;i++){
      const o=bird(this.m,this.mat.solid)
      this.birds.push(o)
      this.scene.add(o)
    }
    for(let i=0;i<15;i++){
      const o=new T.Group()
      for(const s of [-1,1]){
        const wing=this.clone('Flutter',false)
        wing.scale.set(s,1,1)
        o.add(wing)
      }
      this.scene.add(o);this.bugs.push(o)
    }
  }
  fly(t,menu){
    const day=this.weather.day
    for(const [cloud,x,v] of this.clouds){
      cloud.position.x=(x+100+t*v)%200-100
      cloud.material.color.setRGB(.131+1.029*day,.174+.931*day,.391+.684*day)
      cloud.visible=menu||cloud.position.z<-39.112
    }
    for(let i=0;i<this.birds.length;i++){
      const o=this.birds[i],q=t+i*1.539
      const a=.12*t+i*.363
      if(menu){
        o.visible=i<4
        o.scale.setScalar(.374+i*.0214)
        o.position.set(1.17+sin(a+.617)*8.1-i*3.616,3.989+.39*sin(i+q*.94)+.431*i,-12.371-i*1.418-2.681*cos(a))
        o.rotation.y=-a+1.501
      }else{
        o.visible=day>.437
        o.scale.setScalar(.64)
        const z=i%2?-17.944:18.239
        o.position.set(sin(a+i*.171)*11,3.498+sin(q*.419),z-5.764*cos(a))
        o.rotation.y=-a+1.57
      }
      for(const c of o.children)c.rotation.z=c.scale.x*(.149+.55*sin(q*4.186))
    }
    for(let i=0;i<this.bugs.length;i++){
      const b=this.bugs[i]
      b.visible=menu?i<3:day>.446
      if(!b.visible)continue
      const q=t*.81+i*2.461
      const x=menu?[-.892,3.343,-2.946][i]:sin(i*42)*15
      const z=menu?[.616,.029,.84][i]:cos(i*15)*11
      b.position.set(x+.61*cos(q),.719+.31*cos(q*1.13)+.121*sin(q*3.131)+(menu?0:earth(x,z)),z+.413*sin(q))
      b.rotation.y=-q
      b.scale.setScalar(menu?.61:.68)
      for(const part of b.children)part.rotation.z=part.scale.x*(.314+.78*sin(q*21.6))
    }
    for(const [o,y] of this.boats){
      o.position.y=y+.045*sin(t*1.34+y*5)
      o.rotation.z=.039*cos(t*1.54+y)
      o.rotation.x=.048*sin(t*1.33)
    }
  }
  cover(){
    if(this.map)this.map.visible=false
    this.menu=true
    this.boats=[]
    if(!this.card){
      this.card=new T.Group();this.scene.add(this.card)
      this.card.add(this.clone('Promontory',false))
      this.field(title,this.card,true)
      this.menuBoats=this.boats
    }
    this.boats=this.menuBoats
    this.card.visible=true
    this.weather.u.lantern.value=1
    this.keepers.forEach((k,i)=>{
      this.card.add(k.a)
      k.teleport(i?2.178:.483,i?.005:.005,i?-.072:.135,i?-.341:.169,i?1.046:1.012)
      k.speed=k.action=k.wave=k.bounce=0
      k.a.visible=true
    })
    this.curtain=0
    this.weather.lights=[]
    this.t=0
  }
  beginViewport(c,rect){
    const [x,y,w,h]=rect
    this.r.setViewport(x,this.h-y-h,w,h)
    this.r.setScissor(x,this.h-y-h,w,h)
    this.r.setScissorTest(true)
    this.r.clear()
    c.aspect=w/h
    c.updateProjectionMatrix()
  }
  drawCover(dt){
    const t=this.t,cam=this.cameras[0],w=this.w,h=this.h
    const narrow=w/h<1.16
    this.beginViewport(cam,[0,0,w,h])
    this.weather.setTime(t,10.6,true,tmp.set(.42,.91,-1.436),7.51)
    this.weather.illuminate(tmp.set(0,1,0))
    this.fly(t,true)
    this.keepers.forEach(k=>k.animate(t,dt,null,true))
    const drift=.038*sin(t*.296)*this.motion+this.pointer.x*.041*this.motion
    const ratio=cam.aspect
    cam.fov=narrow?min(58,53/ratio**.287):35.86
    cam.position.set((narrow?1.36:.07)+drift,narrow?2.22:2.226+sin(t*.49)*.022*this.motion,6.74+max(0,1.48-ratio)*1.954)
    cam.lookAt(narrow?1.36:mix(.518,-.188,smooth(1.21,2.024,ratio)),narrow?1.55:1.423,-.094)
    cam.updateProjectionMatrix()
    this.r.shadowMap.needsUpdate=true
    if(this.quality>.79)this.lens.render(this.scene,cam,cam.position.z+.044)
    else this.r.render(this.scene,cam)
  }
  start(s){
    if(!this.play)this.play=new Field(this)
    this.play.start(s)
  }
  draw(dt,state,split,actions){
    this.t+=dt
    this.r.info.reset()
    if(this.menu)this.drawCover(dt)
    else this.play.render(dt,state,split,actions)
    this.r.setScissorTest(false)
  }
}
