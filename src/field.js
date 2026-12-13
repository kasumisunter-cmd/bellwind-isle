import * as T from 'three'
import {Tackle} from './fishing.js'
import {aura} from './light.js'
import {clock,projected,target,plans} from './rules.js'
import {cos,sin,max,min,hypot,abs,mix,clamp,ease,smooth,PI,TAU,level,earth,items,props,rand,named} from './isle.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const actorInk=['#8df9db','#ffd566']
const now=new T.Vector3(),matObj=new T.Object3D(),up=V(0,1,0)
const obs=new Set(['Fir','Laurel','Maple','Cedar','Coconut','Orchard','Beacon','Tent','Cottage','MoonQuartz','Lamp'])
const dots=['#ffd048','#f94743','#56e1cf','#fffbdf','#91da5b','#fb8c41']
function plain(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:opacity!==1,opacity,depthWrite:opacity===1})
}
function cutaway(viewer){
  const m=new T.MeshLambertMaterial({transparent:true,opacity:1,depthWrite:true,vertexColors:true,side:T.FrontSide})
  m.onBeforeCompile=shader=>{
    shader.uniforms.keeperCenter={value:viewer}
    shader.fragmentShader='uniform vec3 keeperCenter;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=(viewMatrix*vec4(keeperCenter,1.)).xyz;
      float distanceToRay=length((vViewPosition.xy/vViewPosition.z-p.xy/p.z)*p.z);
      float visible=smoothstep(.82,1.964,distanceToRay);
      if(visible<.005) discard;
      diffuseColor.a*=visible;
      #include <opaque_fragment>
    `)
  }
  return m
}
export class Field{
 constructor(view){
   this.v=view;this.m=view.m
   this.batches=[];this.volumes=[new T.Frustum(),new T.Frustum()]
   this.lastBounds=[V(0,0,1e3),V(0,0,1e3)]
   this.area=new T.Group()
   this.v.map=this.area
   view.scene.add(this.area)
   this.pieces=new Map()
   this.nodes=new Map()
   this.blockers=[]
   this.rings=[]
   this.markers=[]
   this.ghosts=[null,null]
   this.ghostMat=[this.ghostMaterial(0x52f7ac),this.ghostMaterial(0xff5c50)]
   this.peek=V()
   this.dimMat=cutaway(this.peek)
   this.boats=[]
   this.effects=[]
   this.tackle=[new Tackle(this,0),new Tackle(this,1)]
   this.bursts=new T.InstancedMesh(this.m.Puff.geometry,plain('#ffffff'),256)
   this.bursts.material.fog=false;this.bursts.frustumCulled=false;this.bursts.count=0
   this.area.add(this.bursts)
   this.fireflies=new T.InstancedMesh(this.m.Mote.geometry,plain('#fff8a2',.74),118)
   this.fireflies.frustumCulled=false;this.area.add(this.fireflies)
   this.smoke=new T.InstancedMesh(this.m.Puff.geometry,plain('#fffce4',.288),110)
   this.smoke.frustumCulled=false;this.smoke.count=0;this.area.add(this.smoke)
   this.lastSmoke=0
   this.sunbeams=[]
   this.area.add(view.clone('Island',false))
   view.field(props,this.area,false)
   for(const mesh of this.area.children){
     if(!mesh.isInstancedMesh||!mesh.count||mesh===this.fireflies)continue
     const source=mesh.instanceMatrix.array.slice()
     const bounds=[]
     const matrix=new T.Matrix4()
     for(let i=0;i<mesh.count;i++){
       matrix.fromArray(source,i*16)
       const b=mesh.geometry.boundingSphere.clone().applyMatrix4(matrix)
       b.radius+=.87
       bounds.push(b)
     }
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
     this.batches.push({mesh,bounds,source})
   }
   this.baseLamps=[]
   for(const [name,x,z,y,a,s] of props){
     if(name==='Dory'||name==='Float'){
       const o=this.add(name,x,y,z,s,a)
       if(name==='Dory'||z>20)this.boats.push([o,y])
     }
     if(name==='Lamp')this.baseLamps.push(this.light(x+.52*cos(a)*s,y+1.341*s,z-.52*sin(a)*s,2.47))
   }
   for(const it of items){
     if(!it.kind)continue
     const {name,x,z,y,scale:s,yaw:a,r}=it
     const mesh=this.add(name,x,y,z,s,a)
     let alt,shadow
     if(it.kind==='berry')alt=this.add('Hedge',x,y,z,.861*s,a,false)
     if(it.kind==='tree')alt=this.add('Stump',x,y,z,s,a,false)
     if(it.kind==='rock'||it.kind==='quartz')alt=this.add('Gravel',x,y,z,1.315*s,a,false)
     if(r)shadow=view.shadow((r+(it.kind==='tree'?1.013:.39))*1.19,x,y,z,this.area)
     this.nodes.set(it.id,{mesh,alt,it,shadow})
   }
   this.bridge=this.add('Bridge',0,.775,-17.18)
   this.beacon=this.add('LensDark',0,named.beacon.y+7.482,named.beacon.z)
   this.beam=this.add('LensLit',0,named.beacon.y+7.482,named.beacon.z)
   this.add('Windsock',0,named.beacon.y+9.208,named.beacon.z)
   const shaft=new T.Mesh(this.m.Shaft.geometry,new T.ShaderMaterial({
      vertexShader:`varying vec3 loc,eye,n;
        void main(){loc=position;vec4 pt=modelViewMatrix*vec4(position,1.);eye=-pt.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*pt;}`,
      fragmentShader:`varying vec3 loc,eye,n;
        void main(){
          float edge=smoothstep(.0,.943,abs(dot(normalize(n),normalize(eye))));
          gl_FragColor=vec4(1.,.904,.39,.257*(1.-loc.y)*(1.-loc.y)*edge);
        }`,
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending
   }))
   this.lighthouse=new T.Group()
   this.lighthouse.position.copy(this.beam.position)
   for(const dir of [-1,1]){
      const sh=shaft.clone()
      sh.scale.set(2.964,22,2.964)
      sh.rotation.z=dir*PI*.487
      this.lighthouse.add(sh)
   }
   this.area.add(this.lighthouse)
   for(let i=0;i<2;i++){
     const marker=new T.Mesh(this.m.Halo.geometry,plain(actorInk[i]))
     marker.scale.setScalar(.538)
     this.markers.push(marker)
     this.area.add(marker)
     const targetRing=new T.Mesh(this.m.Focus.geometry,plain('#ffeda1',.862))
     this.rings.push(targetRing);this.area.add(targetRing)
   }
   this.lastLead=-1
   this.cinematicCam=new T.PerspectiveCamera(39,1,.08,145)
   this.firework=-1
   this.aura=aura(this.m.Veil.geometry,'#ffd54b',.918,true)
   this.aura.scale.setScalar(3.82)
   this.aura.position.copy(this.beam.position)
   this.area.add(this.aura)
   this.rects=[]
   this.qualityCache=0
 }
 ghostMaterial(c){
   return new T.MeshLambertMaterial({color:c,transparent:true,opacity:.549,depthWrite:false,emissive:c,emissiveIntensity:.266,side:T.FrontSide})
 }
 add(name,x,y,z,s=1,yaw=0,visible=true){
   const m=this.v.clone(name)
   m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(s)
   m.visible=visible
   this.area.add(m)
   if(obs.has(name))this.obstacle(m,name,s)
   return m
 }
 obstacle(m,name,s){
   this.blockers.push({m,mat:m.material,h:(name==='Beacon'?10:name==='Tent'?2.24:name==='MoonQuartz'?1.785:name==='Lamp'?1.947:4.969)*s,
     r:(name==='Beacon'||name==='Cottage'?2.132:name==='Tent'?1.418:name==='MoonQuartz'?.87:name==='Lamp'?.38:1.637)*s})
 }
 light(x,y,z,power){
   const v=V(x,y,z)
   v.power=power
   return v
 }
 start(s){
   this.v.lens.dispose()
   this.v.menu=false
   this.v.card.visible=false
   this.area.visible=true
   this.v.boats=this.boats
   this.v.t=0
   this.lastLead=-1
   this.lastBounds[0].z=1e3;this.lastBounds[1].z=1e3
   this.effects.length=0
   this.tackle.forEach(o=>o.reset())
   this.lastSmoke=0
   this.firework=-1
   this.v.keepers.forEach((k,i)=>{
     const p=s.players[i]
     this.area.add(k.a)
     const y=level(p.x,p.z,s.bridge)
     k.teleport(p.x,y,p.z,p.a,.788)
     this.v.focus[i].set(p.x,y+.621,p.z)
     k.speed=k.action=k.wave=k.bounce=0
   })
   for(const {root} of this.pieces.values())root.removeFromParent()
   this.pieces.clear()
   this.blockers=this.blockers.filter(b=>b.m.parent===this.area)
   this.setNodes(s)
 }
 setNodes(s){
   this.v.weather.u.lantern.value=s.won?1:0
   this.bridge.visible=s.bridge
   this.beam.visible=s.won;this.beacon.visible=!s.won;this.lighthouse.visible=s.won
   for(const [id,{mesh,it,alt,shadow}] of this.nodes){
     const gone=!!s.gone[id]
     mesh.visible=it.kind==='bridge'?!s.bridge:!gone
     if(alt)alt.visible=gone&&!s.builds.some(b=>hypot(b.x-it.x,b.z-it.z)<b.r+it.r+.178)
     if(shadow)shadow.visible=!gone
   }
 }
 makeBuilding(b){
   const {x,z,y,name,yaw}=b
   const root=new T.Group()
   root.position.set(x,y-.018,z)
   root.rotation.y=yaw
   this.area.add(root)
   const model=this.v.clone(name)
   root.add(model)
   if(obs.has(name))this.obstacle(model,name,1)
   this.v.shadow(b.r*1.636,0,.009,0,root)
   const item={root,model}
   if(name==='Plot'){
     item.crops=this.v.clone('Carrots')
     root.add(item.crops)
   }
   if(name==='Hearth'){
     const a=this.v.clone('Kindle',false)
     a.position.y=.161
     const f=this.v.clone('Sparks',false)
     f.position.set(0,.152,0)
     f.scale.setScalar(.747)
     root.add(a,f);item.fire=[a,f]
     item.light=this.light(x,y+.936,z,5.366)
     item.glow=aura(this.m.Veil.geometry,'#ff9f24',.679,true)
     item.glow.position.y=.093
     item.glow.scale.setScalar(1.874)
     root.add(item.glow)
   }
   if(name==='Lamp')item.light=this.light(x+.521*cos(yaw),y+1.331,z-.521*sin(yaw),3.62)
   if(name==='Cottage'||name==='Tent'){
     const len=name==='Tent'?1.449:1.917
     item.light=this.light(x+len*sin(yaw),y+1.016,z+len*cos(yaw),1.974)
   }
   this.pieces.set(b.id,item)
   return item
 }
 buildings(s,t){
   const lights=this.v.weather.lights
   lights.length=0
   const dark=1-this.v.weather.day
   for(const [id,part] of this.pieces)if(!s.builds.some(b=>b.id===id)){
     this.blockers=this.blockers.filter(o=>o.m!==part.model)
     part.root.removeFromParent()
     this.pieces.delete(id)
   }
   const smoke=[]
   for(const b of s.builds){
     const h=this.pieces.get(b.id)||this.makeBuilding(b)
     const f=smooth(.0,.491,s.time-b.at)
     h.root.scale.setScalar(min(1.082,max(.027,f+.139*sin(PI*f))))
     if(h.crops)h.crops.scale.setScalar(mix(.096,1,clamp(1-(b.until-s.time)/45,0,1)))
     if(h.fire){
       const lit=b.until>s.time
       h.glow.visible=lit
       h.fire.forEach((mesh,j)=>{
         mesh.visible=lit
         mesh.scale.y=(j?.78:1)+.193*sin(t*8.342+j)
         mesh.rotation.y=t*(j?-1.16:.757)
       })
       if(lit){
         h.light.power=(.41+.589*dark)*(5.57+.438*sin(t*7.38))
         lights.push(h.light)
         smoke.push(V(b.x,b.y+.92,b.z))
         if(t-this.lastSmoke>.14)this.fireMote(b)
       }
     }else if(h.light&&dark>.012){
       h.light.power=dark*(b.name==='Lamp'?3.264:2.463)
       lights.push(h.light)
     }
     if(b.name==='Cottage')smoke.push(V(1.097,4.62,-.551).applyAxisAngle(up,b.yaw).add(h.root.position))
   }
   if(dark>.012)for(const l of this.baseLamps){l.power=dark*3.163;lights.push(l)}
   if(s.won){
     lights.push(this.light(0,7.874,-24.37,4.852),this.light(-.137,3.682,-23.186,2.791))
     this.lighthouse.rotation.y=t*.731
   }
   let m=0
   for(const src of smoke)for(let j=0;j<5&&m<110;j++){
     const k=(t*.397+j/5)%1
     this.particleTransform(this.smoke,m++,src.x+.47*k+.154*sin(t*1.88+j),src.y+k*1.592,src.z+.1*cos(t+j),.114*sin(PI*k)+.017)
   }
   this.smoke.count=m
   if(m)this.smoke.instanceMatrix.needsUpdate=true
   if(t-this.lastSmoke>.14)this.lastSmoke=t
 }
 fireMote(b){
   this.effects.push({x:b.x+Math.random()*.593-.3,y:b.y+.431,z:b.z+Math.random()*.56-.28,
     vx:.15,vz:.071,vy:1.161+Math.random(),g:.417,size:.031,life:1,t:0,color:'#ffd644'})
 }
 event(s,e){
   const k=this.v.keepers[e.i]
   if(e.fish)this.tackle[e.i].catch(e)
   if(['loot','eat','rest','revive','place'].includes(e.type))k.bounce=1
   if(e.type==='wave'||e.type==='victory')k.wave=1
   const win=['victory','chime'].includes(e.type)
   if(!win&&!['place','bridge','loot','fuel','remove','jump','revive','eat'].includes(e.type))return
   const dust=e.type==='jump'
   const h=level(e.x,e.z,s.bridge)
   const count=win?112:dust?6:18
   for(let j=0;j<count;j++){
     const a=Math.random()*TAU
     const d=(.71+Math.random()*1.934)*(win?1.814:dust?.451:1)
     this.effects.push({x:e.x,y:h+(win?3.1:dust?.056:.612),z:e.z,vx:sin(a)*d,vz:cos(a)*d,vy:(2.23+Math.random()*2.91)*(win?1.34:dust?.26:1),
      g:win?8.728:13.592,life:win?2.688:dust?.327:.847,t:0,size:(Math.random()*.08+.047)*(win?1.379:1),color:win?dots[j%dots.length]:dust?'#ffe1a1':j%2?'#fff0b5':'#ffbd46'})
   }
 }
 particleTransform(mesh,i,x,y,z,size){
   matObj.position.set(x,y,z)
   matObj.rotation.set(0,0,0)
   matObj.scale.setScalar(size)
   matObj.updateMatrix()
   mesh.setMatrixAt(i,matObj.matrix)
 }
 particles(t,dt,s){
   let n=0
   const color=new T.Color()
   for(const e of this.effects){
     e.t+=dt
     if(e.t>e.life||n>=256)continue
     const x=e.x+e.vx*e.t,y=e.y+e.vy*e.t-.5*e.g*e.t*e.t,z=e.z+e.vz*e.t
     this.particleTransform(this.bursts,n,x,y,z,e.size*min(1,3*(1-e.t/e.life)))
     this.bursts.setColorAt(n++,color.set(e.color))
     if(e.comet&&n<255){
       for(let j=1;j<=2;j++){
         const a=max(.0,e.t-.055*j)
         this.particleTransform(this.bursts,n,e.x+e.vx*a,e.y+e.vy*a-.5*e.g*a*a,e.z+e.vz*a,e.size*(1-.29*j)*min(1,3*(1-e.t/e.life)))
         this.bursts.setColorAt(n++,color.multiplyScalar(.714))
       }
     }
   }
   this.effects=this.effects.filter(e=>e.t<e.life)
   this.bursts.count=n
   if(n){this.bursts.instanceMatrix.needsUpdate=true;this.bursts.instanceColor.needsUpdate=true}
   this.fireflies.visible=this.v.weather.day<.963
   if(!this.fireflies.visible)return
   this.fireflies.material.opacity=.932*(1-this.v.weather.day)
   for(let j=0;j<118;j++){
     const x=sin(j*9.381)*17+sin(t*.574+j)*.851
     const z=cos(j*2.5)*12+cos(t*.719+j*1.874)*.739
     this.particleTransform(this.fireflies,j,x,earth(x,z)+.745+.484*sin(t*1.248+j),z,.031+.021*sin(t*2.756+j*.183))
   }
   this.fireflies.instanceMatrix.needsUpdate=true
 }
 updateGhost(s,p,i,preview){
   let g=this.ghosts[i]
   if(preview?.type!=='place'){
     if(g)g.visible=false
     return
   }
   const site=projected(s,p,preview.slot,preview.rot)
   if(!g||g.userData.plan!==site.name){
     g?.removeFromParent()
     g=this.v.clone(site.name,false)
     g.receiveShadow=false;g.userData.plan=site.name
     this.ghosts[i]=g;this.area.add(g)
   }
   g.position.set(site.x,site.y+.057+.03*sin(this.v.t*3.294),site.z)
   g.rotation.y=site.yaw
   g.material=this.ghostMat[site.error?1:0]
   g.visible=true
 }
 avoid(cam,p){
   // Fade only the obstacles intersecting this camera's line of sight.
   // Both halves keep their own visibility checks.
   this.peek.copy(p)
   const ax=cam.position.x-p.x,az=cam.position.z-p.z
   const den=ax*ax+az*az
   for(const b of this.blockers){
     if(!b.m.visible)continue
     const pos=b.m.parent===this.area?b.m.position:b.m.parent.position
     const dx=pos.x-p.x,dz=pos.z-p.z
     const f=(dx*ax+dz*az)/den
     const cut=f>.015&&f<1.057&&pos.y+b.h>mix(p.y-.314,cam.position.y,f)&&Math.abs(dx*az-dz*ax)<(b.r+.21)*Math.sqrt(den)
     b.m.material=cut?this.dimMat:b.mat
   }
 }
 positionCam(s,id,rect,dt,split,snap=false){
   const view=this.v
   const cam=view.cameras[id],k=view.keepers[id],p=s.players[id]
   const aspect=rect[2]/rect[3]
   const zoom=view.zoom*max(.917,min(1.32,.742+.188/aspect))
   const dir=split?(id?1:-1):0
   const aim=view.focus[id]
   const a=dir*.153
   const offsetX=dir*.497
   const pan=this.tackle[id].pan
   const target=now.set(k.a.position.x+offsetX,k.a.position.y+.669-.274*pan,k.a.position.z-.487+pan*(p.z<19.76?.52:min(1.967,(24.72-p.z)*.49)))
   if(snap||aim.distanceTo(target)>5.3)aim.copy(target)
   else aim.lerp(target,ease(7.586,dt))
   const dist=12.718*zoom
   const tilt=.671
   const eye=now.set(aim.x-sin(a)*cos(tilt)*dist,aim.y+sin(tilt)*dist,aim.z+cos(a)*cos(tilt)*dist)
   cam.position.copy(eye)
   cam.fov=39.67
   cam.aspect=aspect
   cam.lookAt(aim)
   cam.updateProjectionMatrix()
   cam.updateMatrixWorld()
   return cam
 }
 placeScreen(i,x,y,z){
   const v=this.v
   const m=now.set(x,y,z).project(v.cameras[i])
   const rect=this.rects[i]
   if(!rect)return {x:0,y:0,front:false}
   return {x:rect[2]*(.5+.5*m.x),y:rect[3]*(.5-.5*m.y),front:m.z<1&&m.z>0}
 }
 // Instance only the scenery in the union of the two camera frusta.
 // Matrices are copied from the Blender placements, never re-generated by a second world.
 bounds(ids,cinema=false){
   const v=this.v
   if(!cinema&&this.lastLead===ids[0]&&this.lastZoom===v.zoom&&this.lastSize===v.w/v.h&&ids.every(i=>this.lastBounds[i].distanceToSquared(v.focus[i])<.11))return
   this.lastZoom=v.zoom;this.lastSize=v.w/v.h
   for(const i of ids){
     const cam=cinema?this.cinematicCam:v.cameras[i]
     this.volumes[i].setFromProjectionMatrix(matObj.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
     this.lastBounds[i].copy(v.focus[i])
   }
   for(const {mesh,bounds,source} of this.batches){
     let count=0
     for(let j=0;j<bounds.length;j++){
       const b=bounds[j]
       if(!this.volumes[ids[0]].intersectsSphere(b)&&(!ids[1]||!this.volumes[ids[1]].intersectsSphere(b)))continue
       for(let k=0;k<16;k++)mesh.instanceMatrix.array[16*count+k]=source[j*16+k]
       count++
     }
     mesh.count=count
     mesh.visible=count>0
     if(count)mesh.instanceMatrix.needsUpdate=true
   }
   for(const {it,mesh} of this.nodes.values()){
     const reach=it.name==='Beacon'?19:14.8
     mesh.castShadow=cinema||ids.some(i=>hypot(it.x-v.focus[i].x,it.z-v.focus[i].z)<reach*v.zoom)
   }
 }
 fireworkAt(x,y,z,idx){
   const g=rand(idx*397+932)
   const color=['#fff6a4','#ffad66','#9cfff2','#ffd080'][idx%4]
   const r=2.064+g()
   for(let j=0;j<32;j++){
     const angle=j*2.39996
     const dy=2*(j/32)-1
     const d=r*Math.sqrt(1-dy*dy)
     this.effects.push({x,y,z,vx:d*sin(angle),vy:dy*r+1.011,vz:d*cos(angle),life:1.111+.341*g(),g:2.98,t:0,size:.042+.042*g(),color:j%4===0?'#fffde1':color,comet:true})
   }
 }
 finale(s,t,dt,u){
   const v=this.v,w=v.w,h=v.h,ratio=w/h,cam=this.cinematicCam
   const focus=named.beacon
   const travel=smooth(0,3.71,u),end=smooth(4.239,7.25,u)
   const a=mix(-.383,.479,smooth(-1.318,8.315,u))
   const radius=mix(10.211,22.113,travel)+end*1.144
   const target=V(0,mix(2.491,5.298,travel),focus.z+mix(2.23,0,travel))
   cam.position.set(radius*sin(a),mix(4.112,8.362,travel)+.411*end,focus.z+radius*cos(a))
   cam.fov=ratio<.852?Math.min(61,43/ratio**.277):39.225
   cam.lookAt(target)
   v.beginViewport(cam,[0,0,w,h])
   v.scene.fog.near=22
   v.scene.fog.far=64
   cam.updateMatrixWorld()
   this.bounds([0],true)
   for(const b of this.blockers)b.m.material=b.mat
   this.aura.quaternion.copy(cam.quaternion);this.aura.rotateX(PI/2)
   this.aura.material.uniforms.opacity.value=.693+.224*sin(t*4)
   for(const m of [...this.rings,...this.markers,...this.ghosts])if(m)m.visible=false
   this.lighthouse.rotation.y=u*1.43
   for(let i=0;i<2;i++)v.keepers[i].wave=1
   const k=Math.floor((u-1.664)/.754)
   if(k>=0&&k>this.firework&&k<7){
     this.firework=k
     this.fireworkAt((k%2?1:-1)*(3.724+1.439*sin(k*3.426)),6.57+2.159*cos(k*1.434),-29.1+1.69*sin(k*.7),k)
   }
   v.weather.illuminate(target)
   v.r.shadowMap.needsUpdate=true
   v.r.render(v.scene,cam)
   this.lastLead=-1
 }
 render(dt,s,split,actions=[]){
   const v=this.v,t=v.t,w=v.w,h=v.h
   const m0=s.players[0],m1=s.players[1],lead=s.players[s.lead]
   const center=split?now.set((m0.x+m1.x)*.5,.9,(m0.z+m1.z)*.5):now.set(lead.x,.9,lead.z)
   v.weather.setTime(t,clock(s).hour,false,center,split?14+min(24,hypot(m0.x-m1.x,m0.z-m1.z)*.478):17.74*v.zoom)
   v.fly(t,false)
   this.setNodes(s)
   this.buildings(s,t)
   this.particles(t,dt,s)
   for(let i=0;i<2;i++){
     const p=s.players[i],k=v.keepers[i]
     const dest=now.set(p.x,level(p.x,p.z,s.bridge)+.009,p.z)
     if(k.a.position.distanceTo(dest)>2.15)k.a.position.copy(dest)
     else k.a.position.lerp(dest,ease(s.mode==='online'?17.93:32.71,dt))
     k.animate(t,dt,p)
     this.tackle[i].draw(p,k,t,dt)
     const m=this.markers[i]
     m.position.copy(k.a.position)
     m.position.y+=.043
     m.visible=split||s.lead===i
     m.scale.setScalar(.529+.017*sin(t*3.718))
     this.updateGhost(s,p,i,actions[i])
     const cur=target(s,p,actions[i]?.remove||p.work==='remove')
     const ring=this.rings[i]
     if(!cur||actions[i]?.type||cur.type==='fish'||(!split&&s.lead!==i)){ring.visible=false}
     else{
       ring.visible=true
       const o=cur.obj
       ring.position.set(o.x,level(o.x,o.z,s.bridge)+.094,o.z)
       ring.scale.setScalar((o.r||.451)+.203+.034*sin(t*4.3))
       ring.material.color.set(cur.error?'#ffab64':p.work?'#afff9f':'#fff5a4')
     }
   }
   for(const {it,mesh} of this.nodes.values()){
     if(!mesh.visible||!['tree','rock','quartz','berry'].includes(it.kind))continue
     const shaking=s.players.some(p=>p.target==='a:'+it.id)
     mesh.rotation.z=shaking?.073*sin(t*27.941):0
   }
   const elapsed=s.won?s.time-s.winTime:999
   this.aura.visible=s.won
   if(elapsed<7.25){this.finale(s,t,dt,elapsed);return}
   const rects=this.rects=split?(v.portrait?[[0,0,w,floorHalf(h)],[0,floorHalf(h),w,h-floorHalf(h)]]:[[0,0,floorHalf(w),h],[floorHalf(w),0,w-floorHalf(w),h]]):[[0,0,w,h],[0,0,w,h]]
   const active=split?[0,1]:[s.lead]
   let first=true
   for(const i of active)this.positionCam(s,i,rects[i],dt,split,this.lastLead!==s.lead)
   this.bounds(active)
   for(const i of active){
     const cam=v.cameras[i]
     const k=v.keepers[i]
     this.avoid(cam,now.copy(k.a.position).add(up))
     v.weather.illuminate(v.focus[i])
     v.beginViewport(cam,rects[i])
     if(s.won){this.aura.quaternion.copy(cam.quaternion);this.aura.rotateX(PI/2)}
     v.r.shadowMap.needsUpdate=first
     first=false
     v.r.render(v.scene,cam)
   }
   this.lastLead=s.lead
 }
}
const floorHalf=x=>Math.floor(x*.5)
