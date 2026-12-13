// A small lighting stack: painted mesh colours, sun shadows, warm local lights,
// animated water and a sky dome. Every mesh, including the FX carriers, comes from Blender.
import * as T from 'three'
import {ground,cos,sin,abs,min,max,smooth,mix,clamp,TAU} from './isle.js'
const seaVS=`
uniform float tideTime;
varying vec3 P;
void main(){
  vec3 p=position;
  p.y+=.022*sin(p.x*1.28+p.z*.91+tideTime*1.77)+.018*cos(p.z*2.9-tideTime*1.1);
  vec4 pos=modelMatrix*vec4(p,1.);
  P=pos.xyz;
  gl_Position=projectionMatrix*viewMatrix*pos;
}`
const seaFS=`
varying vec3 P;
uniform float tideTime,daylight,postcard,lantern;
uniform sampler2D elevation;
uniform vec3 tint,skyline;
float hash(vec2 v) {
  vec3 p=fract(v.xyx*vec3(123.34,451.21,97.34));
  p+=dot(p,p.yzx+35.789);
  return fract((p.x+p.y)*p.z);
}
float noise(vec2 uv) {
  vec2 f=fract(uv); f=f*f*(3.-2.*f);
  vec2 a=floor(uv);
  return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
}
void main(){
  float t=tideTime;
  vec2 p=P.xz;
  vec2 q=p*vec2(.93,4.1);
  float w=noise(q*.83+vec2(t*.56,t*.29));
  float wave=noise(q*1.56+vec2(-t*.468,.41*t));
  float flow=.6*w+.4*wave;
  vec2 coord=((p-vec2(-26.,-34.))/.25+.5)/vec2(209.,233.);
  float ht=texture2D(elevation,coord).r*4.5-1.;
  if(postcard>.5){
    ht=-.75+.452*smoothstep(-6.,-2.,p.y)+.037*noise(p*2.);
    ht=max(ht,-.77+.49*(1.-smoothstep(2.1,4.,distance(p,vec2(-1.451,-14.91)))));
  }
  float alt=ht+flow*.06-.034;
  float coast=smoothstep(-.58,-.05,alt);
  float broad=noise(p*.223+vec2(.033*t,.043*t));
  float farOff=postcard>.5?smoothstep(5.,34.,-p.y):smoothstep(16.,30.,length(p*vec2(.773,1.)));
  float depth=clamp(.19+.52*farOff+.35*broad-.207*coast+.09*flow,0.,1.);
  vec3 c=mix(vec3(.051,.794,.69),vec3(.006,.309,.585),smoothstep(.204,.889,depth));
  c=mix(c,vec3(.189,.92,.753),coast*.731);
  c*=.906+.23*flow;
  float ripple=smoothstep(.59,.624,flow)*(1.-smoothstep(.68,.705,flow));
  c+=vec3(.104,.151,.167)*ripple*(.39+.61*broad);
  float foam=smoothstep(-.162,-.116,alt+.055*sin(t*1.819+noise(p*1.039)*7.8));
  float edge=1.-smoothstep(.026,.046,abs(alt+.296+.071*sin(t*1.691+flow*10.)));
  foam=max(foam,edge*smoothstep(.28,.54,flow));
  c=mix(c,vec3(.846,1.,.963),foam*.897);
  float sparkle=smoothstep(.72,.842,flow)*smoothstep(.34,.775,wave);
  float glint=pow(max(0.,1.-abs( (P.x-cameraPosition.x)/max(1.,length(P-cameraPosition))+.127)*2.59),7.);
  c+=vec3(.858,.948,1.)*sparkle*(.632+3.21*glint);
  c=mix(c,skyline,.73*smoothstep(9.,64.,distance(cameraPosition,P)));
  vec3 water=c*tint;
  // A train of broken light in the lee of the lighthouse island.
  vec2 toBeacon=p-vec2(0.,-26.332);
  float reach=length(toBeacon);
  float az=atan(toBeacon.x,toBeacon.y);
  float arc=pow(abs(sin(az+t*.731)),12.);
  float path=pow(clamp(1.-abs(toBeacon.x+sin(p.y*.774+t)*.84)/(2.5+reach*.162),0.,1.),2.);
  float spark=(1.-daylight)*smoothstep(.63,.811,flow);
  water+=vec3(.16,.41,.581)*spark*.45;
  water+=vec3(.221,.436,.53)*foam*.23*(1.-daylight);
  water+=vec3(1.,.642,.163)*lantern*(.11+.89*smoothstep(.49,.713,flow))*
    (.38*arc+.437*path)*smoothstep(27.,5.,reach);
  gl_FragColor=vec4(water,1.);
  #include <colorspace_fragment>
}`
const skyVS=`varying vec3 d;
void main(){
  d=position;
  vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);
  gl_Position=q.xyww;
}`
const skyFS=`varying vec3 d;
uniform vec3 skyTop,skyline;
uniform float daylight,tideTime;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(35.23,68.184)))*43074.3); }
void main(){
  vec3 n=normalize(d);
  float a=smoothstep(-.042,mix(.215,.474,daylight),n.y);
  vec3 c=mix(skyline,skyTop,pow(a,.573));
  float sun=clamp(dot(n,normalize(vec3(-.288,.262,-1.))),0.,1.);
  c+=vec3(1.,.762,.38)*pow(sun,16.)*.22*daylight;
  c+=vec3(.54,.383,.18)*pow(sun,374.)*daylight;
  vec2 gp=n.xy*96.;
  float star=hsh(floor(gp));
  float bright=step(.949,star)*(1.-smoothstep(.018,.135,distance(fract(gp),vec2(.5))))*(.71+.289*sin(tideTime*2.+star*3549.));
  c+=vec3(.82,.914,1.)*bright*(1.-daylight);
  float moon=distance(n,normalize(vec3(-.478,.067,-1.)));
  float bite=distance(n,normalize(vec3(-.451,.092,-1.)));
  c+=vec3(.32,.36,.48)*exp(-moon*10.)*(1.-daylight);
  c+=vec3(.91,.8,.524)*(1.-smoothstep(.045,.047,moon))*smoothstep(.039,.041,bite)*(1.-daylight);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
const vhead=`
varying vec3 tideWorld;
uniform float tideTime;
uniform vec3 viewerFocus;
`
const fragHead=`
varying vec3 tideWorld;
uniform vec3 viewerFocus;
uniform vec3 sunset;
uniform float daylight;
uniform vec4 fires[8];
uniform float tideTime;
`
function surface(kind,U){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:kind==='hero'?T.FrontSide:T.DoubleSide})
  mat.customProgramCacheKey=()=>`bw-${kind}`
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,U)
    const tree=kind==='canopy',flowers=kind==='flora',cloth=kind==='flag',land=kind==='land'
    const wind=tree||flowers||cloth
    const strength=tree?'.022':cloth?'.13':'.087'
    s.vertexShader=vhead+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mat4 objMat=modelMatrix;
    #ifdef USE_INSTANCING
      objMat=modelMatrix*instanceMatrix;
    #endif
    vec3 tideRoot=objMat[3].xyz;
    ${wind?`
      float phase=tideTime*1.904+tideRoot.x*1.47+tideRoot.z*.84+position.y*.893;
      float breeze=sin(phase)+.46*sin(phase*2.46);
      transformed.x+=${strength}*breeze*${cloth?'position.x*.42':'max(0.,position.y)'};
      transformed.z+=${strength}*cos(phase*1.13)*${cloth?'position.x':'max(0.,position.y)*.43'};
    `:''}
    tideWorld=(objMat*vec4(transformed,1.)).xyz;
    `)
    s.fragmentShader=fragHead+s.fragmentShader.replace('#include <opaque_fragment>',`
    // Warm reflected light along softened edges and cool, coloured shadows.
    vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));
    vec3 viewDir=normalize(cameraPosition-tideWorld);
    float rim=pow(1.-abs(dot(wn,viewDir)),3.);
    float up=max(.0,.54+.46*wn.y);
    float sunSide=clamp(dot(wn,normalize(vec3(-.33,.47,-.83)))+.062,.0,1.);
    vec3 base=diffuseColor.rgb;
    outgoingLight+=sunset*rim*(sunSide*.42+.038)*(.152+base);
    ${kind==='hero'?`
      outgoingLight+=base*(.099+.024*daylight);
      outgoingLight+=vec3(.17,.143,.081)*pow(clamp(dot(wn,normalize(viewDir+vec3(-.39,.725,.43))),0.,1.),26.)*up*daylight;
    `:''}
    ${land?`
      float patches=sin(tideWorld.x*1.73+sin(tideWorld.z*1.47))*.032+sin(tideWorld.x*.62+tideWorld.z*.53)*.027;
      outgoingLight*=1.+patches;
    `:''}
    for(int k=0;k<8;k++){
      if(fires[k].w<.001) break;
      vec3 toward=fires[k].xyz-tideWorld;
      float ds=dot(toward,toward);
      float lit=max(dot(wn,normalize(toward))*.67+.407,.068);
      float fade=max(0.,1.-ds/28.);
      outgoingLight+=(base+.032)*vec3(1.,.509,.114)*fires[k].w*fade*fade/(.714+ds*.831)*lit;
    }
    ${kind==='house'?`
      float lamp=smoothstep(.916,.988,base.r)*smoothstep(.544,.62,base.g)*(1.-smoothstep(.242,.354,base.b));
      outgoingLight+=lamp*base*vec3(1.,.627,.304)*(1.-daylight)*.746;
    `:''}
    // Soft highlight rolloff, preserving the pigments of chalk, fruit and fur.
    outgoingLight=max(vec3(0.),outgoingLight);
    vec3 br=max(vec3(0.),outgoingLight-.794);
    outgoingLight=min(outgoingLight,vec3(.794))+.248*(1.-exp(-br*4.04));
    #include <opaque_fragment>`)
  }
  return mat
}
const uniform=value=>({value})
const tone=h=>new T.Color(h)
export class Weather {
  constructor(scene,models){
    this.scene=scene
    const data=new Uint8Array(ground.y.map(t=>clamp(Math.round((t*.001+1)/4.5*255),0,255)))
    const tex=new T.DataTexture(data,ground.w,ground.h,T.RedFormat)
    tex.minFilter=tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
    const U=this.u={
      tideTime:uniform(0),daylight:uniform(1),viewerFocus:uniform(new T.Vector3()),
      sunset:uniform(tone('#ffdb8d')),skyline:uniform(tone('#ffefc1')),skyTop:uniform(tone('#37c1fc')),
      fires:uniform(Array.from({length:8},()=>new T.Vector4(0,0,0,0))),
      tint:uniform(tone('#ffffff')),elevation:uniform(tex),postcard:uniform(1),lantern:uniform(0)
    }
    this.mats={}
    for(const id of ['solid','hero','flora','canopy','land','flag','house'])this.mats[id]=surface(id,U)
    const sky=models.Dome.clone(),sea=models.Ocean.clone()
    sky.material=new T.ShaderMaterial({uniforms:U,vertexShader:skyVS,fragmentShader:skyFS,side:T.BackSide,depthWrite:false,depthTest:false})
    sky.frustumCulled=false
    sky.renderOrder=-100
    sea.material=new T.ShaderMaterial({uniforms:U,vertexShader:seaVS,fragmentShader:seaFS})
    this.sea=sea
    this.hemi=new T.HemisphereLight('#fff6e4','#eee1fd',1.756)
    this.sun=new T.DirectionalLight('#ffeed7',2.882)
    this.sun.castShadow=true
    this.sun.shadow.bias=-.000218
    this.sun.shadow.normalBias=.021
    this.sun.shadow.radius=2.6
    this.sun.shadow.mapSize.set(2048,2048)
    this.sun.shadow.camera.near=.5
    this.sun.shadow.camera.far=102
    this.sun.shadow.intensity=.924
    this.fill=new T.DirectionalLight('#b9edff',.587)
    this.fill.position.set(2.9,4,-6.75)
    scene.fog=new T.Fog('#a4ebff',8,48)
    scene.add(this.hemi,this.sun,this.sun.target,this.fill,sky,sea)
    this.day=1
    this.lights=[]
  }
  setTime(time,hour,menu,center,size) {
    const u=this.u
    const day=smooth(5.13,7.42,hour)*(1-smooth(17.86,20.17,hour))
    const warm=smooth(15.752,18.781,hour)*(1-smooth(18.934,20.386,hour))+.81*smooth(4.9,6.4,hour)*(1-smooth(6.463,8.421,hour))
    this.day=day; u.daylight.value=day; u.postcard.value=menu?1:0
    this.sea.position.y=menu?-.55:0
    u.tideTime.value=time
    const blend=(o,a,b,c)=>o.set(a).lerp(tone(b),day).lerp(tone(c),warm)
    blend(u.skyTop.value,'#192860','#0b9ee6','#7b7bce')
    blend(u.skyline.value,'#9776ba','#cbf6ff','#ffe4b3')
    blend(u.tint.value,'#3b60a0','#ffffff','#fc997b')
    blend(u.sunset.value,'#7d90ed','#ffdb8d','#ff8e31')
    const s=this.sun
    blend(s.color,'#899dff','#fff0d5','#ffad5b')
    s.intensity=mix(1.78,2.522,day)+warm*.513
    const v=menu?.708:(hour-7)*.091+.417
    s.target.position.copy(center)
    s.position.copy(center).add(new T.Vector3(-.84,menu?1.12:1.511-.55*warm,v*.716).normalize().multiplyScalar(48))
    s.shadow.normalBias=menu?.0094:.032
    s.shadow.bias=menu?-.000081:-.00028
    const cam=s.shadow.camera
    if(cam.right!==size){
      Object.assign(cam,{left:-size,right:size,bottom:-size,top:size})
      cam.updateProjectionMatrix()
    }
    this.hemi.intensity=mix(1.389,1.728,day)
    blend(this.hemi.color,'#8796ec','#fffcf4','#ffdfef')
    blend(this.hemi.groundColor,'#4a487e','#ffd9bd','#ffa47d')
    blend(this.fill.color,'#788de5','#caecff','#c8b0ff')
    this.fill.intensity=mix(.398,.728,day)
    let fog=this.scene.fog
    blend(fog.color,'#44558e','#a5dcea','#fbb896')
    fog.near=menu?6.915:12.5
    fog.far=menu?45:mix(30,43,day)
  }
  illuminate(p) {
    this.u.viewerFocus.value.copy(p)
    const v=this.u.fires.value
    const lights=this.lights.slice().sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p))
    for(let i=0;i<8;i++){
      const l=lights[i]
      if(!l||l.distanceToSquared(p)>500)v[i].set(0,0,0,0)
      else v[i].set(l.x,l.y,l.z,l.power)
    }
  }
}
export function aura(geo,color,opacity,glow=false){
  const mat=new T.ShaderMaterial({
    uniforms:{ink:uniform(tone(color)),opacity:uniform(opacity)},
    vertexShader:`varying vec2 uvLocal;
    void main(){
      uvLocal=position.xz;
      vec4 p=vec4(position,1.);
      #ifdef USE_INSTANCING
       p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`,
    fragmentShader:`varying vec2 uvLocal;
    uniform vec3 ink;
    uniform float opacity;
    void main(){
      float d=length(uvLocal);
      float f=max(0.,1.-d);
      gl_FragColor=vec4(ink,opacity*${glow?'pow(f,2.)':'smoothstep(1.,0.,min(d,1.))'});
      #include <colorspace_fragment>
    }`,
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:glow?T.AdditiveBlending:T.NormalBlending
  })
  return new T.Mesh(geo,mat)
}
