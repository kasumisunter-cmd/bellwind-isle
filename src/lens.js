import * as T from 'three'
// Tilt-shift focus on the live title. The depth buffer belongs to the same
// camera as the colour pass. The quad is the Blender-exported Veil.
export class Lens {
  constructor(renderer,models){
    this.r=renderer
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.uniforms={
      frame:{value:null},depthImage:{value:null},px:{value:new T.Vector2()},
      focus:{value:6.8},clipRange:{value:new T.Vector2()},strength:{value:1}
    }
    const material=new T.ShaderMaterial({
      uniforms:this.uniforms,depthTest:false,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 uvScreen;
      void main(){uvScreen=position.xz*.5+.5;gl_Position=vec4(position.xz,0.,1.);}`,
      fragmentShader:`varying vec2 uvScreen;
      uniform sampler2D frame,depthImage;
      uniform vec2 px,clipRange;
      uniform float focus,strength;
      void main(){
        vec2 st=uvScreen;
        float z=texture2D(depthImage,st).x;
        float d=(clipRange.x*clipRange.y)/(clipRange.y-z*(clipRange.y-clipRange.x));
        float blur=smoothstep(.104,.78,abs(d-focus)/focus)*strength;
        blur+=smoothstep(.17,.398,(focus-d)/focus)*.71;
        vec3 color=texture2D(frame,st).rgb;
        if(blur>.011){
          vec3 sum=color;
          vec2 v=vec2(1.,0.);
          const mat2 spin=mat2(-.73737,.67549,-.67549,-.73737);
          for(int i=0;i<19;i++){
            v=spin*v;
            vec2 delta=v*sqrt(float(i)+.61)*px*blur;
            sum+=texture2D(frame,st+delta).rgb;
          }
          color=mix(color,sum/20.,smoothstep(0.,.12,blur));
        }
        float l=dot(color,vec3(.2126,.7152,.0722));
        vec3 cool=vec3(.006,.019,.032)*(1.-smoothstep(.0,.21,l));
        color=pow(max(color,vec3(0.)),vec3(1.028,1.018,.994))+cool*.443;
        float v=length((st-.5)*vec2(.951,1.042));
        color*=1.01-.175*smoothstep(.38,.78,v);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=.005*(fract(49.32761*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
      }`
    })
    const quad=new T.Mesh(models.Veil.geometry,material)
    quad.frustumCulled=false
    this.scene.add(quad)
  }
  dispose(){
    this.target?.dispose()
    this.target=null
  }
  render(scene,camera,focus){
    const r=this.r
    const w=r.domElement.width,h=r.domElement.height
    if(!this.target||this.target.width!==w||this.target.height!==h){
      this.dispose()
      this.target=new T.WebGLRenderTarget(w,h,{depthBuffer:true,samples:4,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)})
      this.uniforms.frame.value=this.target.texture
      this.uniforms.depthImage.value=this.target.depthTexture
      this.uniforms.px.value.set(1/w,1/h).multiplyScalar(h/905)
    }
    this.uniforms.focus.value=focus
    this.uniforms.clipRange.value.set(camera.near,camera.far)
    r.setRenderTarget(this.target)
    r.clear()
    r.render(scene,camera)
    r.setRenderTarget(null)
    r.render(this.scene,this.camera)
  }
}
