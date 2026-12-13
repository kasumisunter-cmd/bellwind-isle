import {icon} from './ink.js'
import {earth,sin,cos,PI,items,named,names} from './isle.js'
import {mission} from './rules.js'
// Orthographic chart plotted against the Blender terrain samples.
const xy=(x,z)=>[+(250+x*8.68).toFixed(1),+(281+z*8.68).toFixed(1)]
function shore(z,cut){
 const a=[]
 for(let i=0;i<236;i++){
   const theta=i*2*PI/236,dx=cos(theta),dz=sin(theta)
   let r=.14
   while(r<34&&earth(dx*r,z+dz*r)>cut)r+=.12
   a.push(xy(dx*r,z+dz*r))
 }
 return 'M'+a.join(' ')+'Z'
}
function islet(z){
 const sand=shore(z,.065),turf=shore(z,.554)
 return `<path d="${sand}" stroke="#9ef2e6" stroke-width="14" fill="#66c9c4"/>
 <path d="${sand}" stroke="#c08646" stroke-width="1.8" fill="#f6cf86"/>
 <path d="${turf}" fill="#accd67" stroke="#e4df87" stroke-width="4.5"/>`
}
let staticChart
function baseChart(){
 if(staticChart)return staticChart
 staticChart=`<defs><pattern id="wave" patternUnits="userSpaceOnUse" width="50" height="35"><path fill="none" stroke="#e6fff450" stroke-width="1.8" d="m3 14q4 6 8 0 4 6 8 0"/></pattern></defs>
 <rect width="500" height="500" rx="20" fill="#63c9c5"/><rect width="500" height="500" rx="20" fill="url(#wave)"/>
 ${islet(2)}${islet(-25.6)}
 <g fill="none" stroke="#eed182" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
 <path d="M249 167q-14 41 6 72c19 41-25 65-1 89q16 17-11 68t-5 36"/>
 <path d="M119 308q32-34 71-23t77 5q34 20 104-6M232 276 139 220"/>
 </g>
 <rect x="227" y="431" width="24" height="52" rx="2" fill="#c88349" stroke="#754931" stroke-width="2"/>
 <g fill="#634d2c" font-size="12.7" font-weight="900" text-anchor="middle" paint-order="stroke" stroke="#fff4cc" stroke-width="4.1" stroke-linejoin="round">
 <text x="134" y="191">月晶坡</text><text x="324" y="465">南岸渔港</text><text x="379" y="78">风铃灯塔</text>
 </g>
 <g transform="translate(49 48)" fill="#214d58"><path d="M0-12 8 10 0 5-8 10Z"/><text y="-18" text-anchor="middle" font-size="14">北</text></g>`
 return staticChart
}
export function chart(s){
 const focus=mission(s)
 let extra=''
 const b=named.beacon
 const tag=(x,z,name,size=14)=>{
  const [u,v]=xy(x,z)
  const ico=icon(name).replace(/<svg[^>]*>/,`<g transform="scale(${size/24}) translate(-12 -12)" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">`).replace('</svg>','</g>')
  return `<g transform="translate(${u} ${v})">${ico}</g>`
 }
 for(const i of items){
   if(!i.kind||s.gone[i.id])continue
   const [x,y]=xy(i.x,i.z)
   if(i.kind==='tree')extra+=`<path d="M${x} ${y-6}l-5 10h10z" stroke="#397347" fill="#589853"/>`
   if(i.kind==='rock')extra+=`<path d="M${x-4} ${y+3}l2-6h5l2 6z" fill="#848b85" stroke="#536267"/>`
   if(i.kind==='quartz')extra+=tag(i.x,i.z,'crystal',18)
   if(i.kind==='berry')extra+=tag(i.x,i.z,'food',13)
 }
 const portal=s.bridge?`<path d="M250 94V168" stroke="#785134" stroke-width="19"/><path d="M250 94V168" stroke="#deb067" stroke-width="16" stroke-dasharray="6 1"/>`:'<path d="M250 94V168" stroke="#fffbd5" stroke-dasharray="4 5" stroke-width="3"/>'
 const gate=xy(b.x,b.z)
 const god=`<g transform="translate(${gate})" stroke="#773f2e" stroke-width="2"><path d="M-10 9-6-11H6L10 9Z" fill="#fff7df"/><path d="M-8-6H8V0H-8Z" fill="#f26336" stroke="none"/><path d="M-11-11 0-21l11 10Z" fill="#e45b34"/>${s.won?'<circle r="5" fill="#ffe25b" cy="-12"/>':''}</g>`
 const homes=s.builds.map(o=>tag(o.x,o.z,({Cottage:'home',Tent:'home',Hearth:'heat',Lamp:'sun',Plot:'food',Fence:'wood'})[o.name],16)).join('')
 const players=s.players.map((p,i)=>{
   const [x,y]=xy(p.x,p.z)
   return `<g transform="translate(${x} ${y})">
    <circle r="10.6" fill="${i?'#ffb535':'#42e6d2'}" stroke="#163f51" stroke-width="2.73"/>
    <text text-anchor="middle" y="4.56" font-weight="900" font-size="13" fill="#153d4c">${i+1}</text>
   </g>`
 }).join('')
 const [x,y]=focus.point?xy(focus.point.x,focus.point.z):[-40,-40]
 return `<div class="map-body"><svg class="chart" viewBox="0 0 500 500" role="img" aria-label="海岛地图，北边是断桥与灯塔，南边是渔港">
   ${baseChart()}${portal}${extra}${god}${homes}
   <circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#fffdd6" stroke-width="5"/>
   <circle cx="${x}" cy="${y}" r="19" fill="none" stroke="#e45023" stroke-width="3" stroke-dasharray="6 4"/>
   ${players}</svg>
   <div class="map-legend">
     <h3>第 ${Math.min(4,focus.step)} 章</h3>
     <strong>${focus.title}</strong>
     <p>${focus.hint}</p>
     <div><i>1</i> ${names[0]} <i>2</i> ${names[1]}</div>
     <div>${icon('food')} 红莓丛</div><div>${icon('crystal')} 月晶矿</div><div>${icon('heat')} 营火</div>
     <small>灰色岩石可采石，绿色树木可采木。北边的断桥需要先搭好营地。</small>
   </div></div>`
}
