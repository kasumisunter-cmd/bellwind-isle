import chart from '../assets/atlas.json' with {type:'json'}
export const {ground,props,title}=chart
export const {sin,cos,abs,hypot,min,max,round,sqrt,PI,floor,atan2,exp}=Math
export const TAU=PI*2
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export const ease=(k,dt)=>1-exp(-k*dt)
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const angle=(a,b)=>atan2(b.x-a.x,b.z-a.z)
export const turn=(a,b)=>atan2(sin(b-a),cos(b-a))
export function earth(x,z) {
  const g=ground
  x=(x-g.x)/g.d; z=(z-g.z)/g.d
  if(x<0||z<0||x>=g.w-1||z>=g.h-1) return -.5
  const n=floor(x)+floor(z)*g.w,m=n+g.w
  const a=x-floor(x),b=z-floor(z)
  return mix(mix(g.y[n],g.y[n+1],a),mix(g.y[m],g.y[m+1],a),b)*.001
}
export const onBridge=(x,z)=>abs(x)<1.139&&z>=-21.514&&z<=-12.86
export const onPier=(x,z)=>abs(x+1)<1.269&&z>17.543&&z<23.542
export function castSpot(p){
  const side=p.x<-1?-1:1
  if(p.z<19.76)return {x:-1+side*2.574,z:min(19.041,p.z+.472)}
  return {x:p.x+side*.879,z:max(24.119,p.z+1.736)}
}
export const level=(x,z,bridge=false)=>bridge&&onBridge(x,z)?.777:onPier(x,z)?.431:earth(x,z)
export const items=props.flatMap(([name,x,z,y,yaw,scale,r,kind],id)=>r||kind?[{id,name,x,z,y,yaw,scale,r,kind}]:[])
export const named=Object.fromEntries(items.filter(t=>['guide','bridge','beacon','pier'].includes(t.kind)).map(t=>[t.kind,t]))
export function rand(seed) {return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296}
export const names=['柚子','太妃']

