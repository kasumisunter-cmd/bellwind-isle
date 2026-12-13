import {icon} from './ink.js'
import {roundBtn} from './menu.js'
import {words,clock,plans,projected,target,mission,RES,afford} from './rules.js'
import {names,earth,level,smooth,clamp,turn,cos,sin,PI,dist,abs} from './isle.js'
export const pic=(g,key,cls='')=>`<img draggable="false" alt="" class="${cls}" src="${g.pics[key]}">`
export const portrait=(g,i,cls='')=>`<span class="portrait p${i} ${cls}">${pic(g,i?'Toffee':'Mikan')}</span>`
export const keycap=key=>`<kbd>${key}</kbd>`
export const mats=(s,c,withTotal=false)=>Object.entries(c).map(([k,n])=>`<span class="price ${s.bag[k]<n?'short':''}" title="${words[k]}">${icon(k)}${withTotal?s.bag[k]+'/':''}${n}</span>`).join('')
function html(el,txt){if(el.dataset.sig!==txt){el.innerHTML=txt;el.dataset.sig=txt}}
function smallMeter(cls,ico,title){
 return `<div class="gauge ${cls}" data-v="${cls}" title="${title}">${icon(ico)}<span><i></i></span></div>`
}
function playerHud(g,s,i,split){
 const remote=!g.ctrl.owner(i)
 return `<section class="pane p${i} ${remote?'remote':''}" id="pane${i}">
  <div class="status">${portrait(g,i)}
    <div class="status-text">
     <div class="player-title"><b>${names[i]}</b><small>${s.mode==='online'?(remote?'伙伴':'我'):split?(i?'2P':'1P'):'领队'}</small></div>
     ${smallMeter('hp','heart','生命')}${smallMeter('food','hunger','饱腹')}${smallMeter('heat','heat','体温')}
    </div>
  </div>
  <div class="entry-tips"></div>
  <div class="track"></div><div class="toast-layer"></div>
  <div class="interact"></div>
  <div class="build-area"></div>
  <div class="toolstrip"></div>
  <div class="touch"></div>
  <div class="collapse"></div>
  </section>`
}
export class HUD{
 constructor(game){
   this.g=game
   this.root=document.getElementById('screen')
   this.views=[]
   this.tipsUntil=0
 }
 mount(s){
   const g=this.g,split=s.mode!=='solo'
   this.split=split
   this.lead=s.lead
   const ids=split?[0,1]:[s.lead]
   this.root.innerHTML=`<div class="hud ${split?'dual':'single'}">
     ${split?'<div class="division"><b></b></div>':''}
     ${ids.map(i=>playerHud(g,s,i,split)).join('')}
     <div class="supplies">
        <div class="time"></div>
        <div class="bag" title="共享物资">${RES.map(k=>`<span title="${words[k]}">${icon(k)}<b data-k="${k}">${s.bag[k]}</b></span>`).join('')}</div>
     </div>
     <div class="system">
       ${roundBtn('map','map','海岛地图 · M')}
       ${roundBtn('pause','menu','营地菜单 · Esc')}
     </div>
     <div class="quest"></div><div class="news"></div>
     ${s.mode==='online'?'<button class="room-mini" data-a="invite"></button>':''}
     </div>`
   this.layer=this.root.firstElementChild
   this.views=[]
   for(const i of ids){
     const parent=document.getElementById('pane'+i)
     const q=name=>parent.querySelector('.'+name)
     const meters=Array.from(parent.querySelectorAll('.gauge')).map(el=>({el,key:el.dataset.v,bar:el.querySelector('i')}))
     this.views[i]={i,parent,meters,prompt:q('interact'),strip:q('toolstrip'),track:q('track'),builder:q('build-area'),tips:q('entry-tips'),toasts:q('toast-layer'),collapse:q('collapse'),touch:q('touch'),cache:''}
   }
   this.time=this.layer.querySelector('.time')
   this.stocks=this.layer.querySelectorAll('.bag b')
   this.quest=this.layer.querySelector('.quest')
   this.news=this.layer.querySelector('.news')
   this.room=this.layer.querySelector('.room-mini')
   this.layer.insertAdjacentHTML('beforeend','<div class="film"><div class="film-title"><span>风铃重响</span><small>B E L L W I N D　 I S L E</small></div></div>')
   this.touch()
   this.tipsUntil=performance.now()+12200
   this.first=true
   this.qCache=''
 }
 touch(){
   const enabled=this.g.ctrl.touchMode||matchMedia('(pointer:coarse)').matches
   this.touchOn=enabled
   this.layer?.classList.toggle('touch-mode',enabled)
   for(const panel of this.views){
     if(!panel||!this.g.ctrl.owner(panel.i))continue
     const i=panel.i
     panel.touch.innerHTML=enabled?`<div class="stick" data-i="${i}" data-hold="stick"><div class="nub"></div></div>
       <button class="t-act" data-i="${i}" data-hold="hold">${icon('paw')}</button>
       <button class="t-remove" data-i="${i}" data-hold="remove">${icon('restore')}</button>
       <button class="t-jump" data-i="${i}" data-a="jump">${icon('arrow')}</button>`:''
   }
 }
 invalidate(i){if(this.views[i])this.views[i].cache=''}
 event(e){
   const g=this.g
   const v=this.views[e.i]||this.views[g.world.lead]
   if(!v)return
   if(['phase','bridge','victory','chime'].includes(e.type)){
     this.announce(e.text);return
   }
   if(!e.text&&!e.loot)return
   const toast=document.createElement('div')
   toast.className='toast '+e.type
   if(e.loot){
     toast.innerHTML=(e.fish?icon('fish')+'银鳍鱼':'')+Object.entries(e.loot).map(([n,c])=>`<span>${icon(n)} +${c}</span>`).join('')
   }else{
     toast.textContent=e.text
   }
   v.toasts.append(toast)
   setTimeout(()=>toast.remove(),2170)
   if(v.toasts.children.length>3)v.toasts.firstChild.remove()
 }
 announce(txt){
   if(!this.news)return
   this.news.textContent=txt
   this.news.classList.add('shown')
   clearTimeout(this.note)
   this.note=setTimeout(()=>this.news?.classList.remove('shown'),3380)
 }
 tools(v,keys,build){
   const {g}=this,i=v.i
   if(!g.ctrl.owner(i)){
     if(v.strip.textContent)v.strip.replaceChildren()
     return
   }
   v.strip.hidden=!!build
   if(build)return
   const entry=(type,key,name,image)=>`<button class="item-key" data-a="${type}" data-i="${i}">${keycap(key)}${icon(image)}<span>${name}</span></button>`
   html(v.strip,entry('build',keys.build,'建造','hammer')+entry('eat',keys.eat,'进食','hunger')+
   (this.split?'':entry('swap','Tab','换人','paw')))
   const touch=this.touchOn
   const hint=!touch&&performance.now()<this.tipsUntil&&!g.screen
   v.tips.hidden=!hint
   if(hint)html(v.tips,`${keycap(keys.move)} 移动 <s></s> ${keycap(keys.hold)} 长按互动`)
 }
 building(v,s,p,b,keys){
   const g=this.g,i=v.i
   v.parent.classList.toggle('construct',!!b)
   v.parent.classList.toggle('choosing',b?.type==='choose')
   if(!b){
     if(v.cache!=='closed'){v.builder.replaceChildren();v.cache='closed'}
     return
   }
   v.tips.hidden=true
   const pDef=plans[b.slot]
   const place=b.type==='place'
   const info=place?projected(s,p,b.slot,b.rot):null
   const code=[b.type,b.slot,b.rot,...Object.values(s.bag),keys.hold,info?.error].join('|')
   if(code===v.cache)return
   v.cache=code
   const tool=(a,key,name,style='')=>`<button data-a="${a}" class="small-action ${style}" data-i="${i}">${keycap(key)}${name}</button>`
   if(place){
     v.builder.innerHTML=`<div class="placing">
       <b>${pDef.label}</b> <span class="${info.error?'bad':'good'}">${info.error||'移动选址'}</span>
       <div>${tool('confirm',keys.hold,'放置','build-ok')}${tool('rotate',keys.rotate,'旋转')}${tool('build',keys.build,'退出')}</div>
     </div>`
   }else{
     v.builder.innerHTML=`<div class="recipe-book paper" data-clickable>
       <div class="book-title">${icon('hammer')} 建造手册 ${roundBtn('build','close','关闭建造','close-book').replace('data-a=',`data-i="${i}" data-a=`)}</div>
       <div class="grid">
       ${plans.map((t,j)=>`<button data-a="recipe" data-i="${i}" data-slot="${j}" class="recipe ${b.slot===j?'sel':''} ${afford(s,t.cost)?'':'need'}">
        ${g.ctrl.layout(i)===0&&!g.ctrl.gamepad[i]?`<em>${j+1}</em>`:''}
        ${pic(g,t.id)}
        <b>${t.label}</b><small>${mats(s,t.cost)}</small>
        </button>`).join('')}</div>
       <div class="book-foot"><span>${pDef.desc}</span>${tool('confirm',keys.hold,'选址','build-ok')}</div>
       <div class="book-hint">${this.touchOn?'轻点图纸选址，退出手册后长按 ↶ 拆除':keycap(keys.move)+' 选择 <s></s> 长按 '+keycap(keys.remove)+' 拆除已建物'}</div>
       </div>`
   }
 }
 updatePrompt(v,s,p,b,keys){
   const g=this.g,i=v.i,remote=!g.ctrl.owner(i)
   const removing=g.ctrl.pads[i].remove||p.work==='remove'
   const cur=target(s,p,removing)
   let content=''
   const el=v.prompt
   v.collapse.hidden=!p.down
   if(p.down){
     html(v.collapse,`<b>需要伙伴救援</b><span>${Math.ceil(p.down)} 秒后回营地</span>`)
   }else if(remote&&p.preview){
     content=`<span class="prompt partner-plan">${icon('hammer')} 选址 · ${plans[p.preview.slot].label}</span>`
   }else if(!b&&cur&&(!remote||p.work)){
     const loot=cur.loot||cur.cost
     const isRemove=cur.type==='remove'
     const actionKey=isRemove?keys.remove:keys.hold
     const prompt=remote?'协作中':g.ctrl.touchMode?'长按':keycap(actionKey)
     const small=cur.error||(!isRemove&&cur.obj.slot!==undefined&&!remote?'长按 '+keys.remove+' 拆除':'')
     content=`<button data-i="${i}" data-hold="${isRemove?'remove':'hold'}" class="prompt${cur.error?' miss':''}">
       <i class="fill"></i>${prompt}<b>${cur.verb}</b>${loot?mats(s,loot):''}
       </button>${small?`<small>${small}</small>`:''}`
   }else if(!b&&!remote&&!p.down){
     const tear=target(s,p,true)
     if(tear)content=`<button data-i="${i}" data-hold="remove" class="prompt"><i class="fill"></i>${keycap(keys.remove)}<b>${tear.verb}</b></button>`
   }
   html(el,content)
   if(content){
     const a=g.view.keepers[i].a.position,screen=g.view.play.placeScreen(i,a.x,a.y,a.z)
     el.style.left=screen.x+'px'
     el.style.top=(screen.y+Math.min(53,innerHeight*.055))+'px'
     el.style.setProperty('--progress',(p.progress*100)+'%')
   }
   const other=s.players[1-i]
   let ping=null
   if(other.down||other.ping>s.time||dist(p,other)>5.574&&this.split)ping=other
   const guide=mission(s)
   if(!ping&&guide.point&&dist(p,guide.point)>4.11&&(guide.step===3||s.bag.crystal>=4))ping=guide.point
   if(ping&&!b&&g.view.play.rects[i]){
     const r=g.view.play.rects[i]
     const f=g.view.play.placeScreen(i,ping.x,level(ping.x,ping.z,s.bridge)+1.1,ping.z)
     let x=f.x-r[2]/2,y=f.y-r[3]/2
     if(!f.front){x=-x;y=-y}
     const radius=Math.max(abs(x)/(r[2]*.397),abs(y)/(r[3]*.308))
     if(radius>1||other.ping>s.time||other.down){
       const x0=x/Math.max(1,radius),y0=y/Math.max(1,radius)
       v.track.hidden=false
       v.track.style.left=(x0+r[2]/2)+'px';v.track.style.top=(y0+r[3]/2)+'px'
       v.track.style.setProperty('--bearing',Math.atan2(y,x)+'rad')
       html(v.track,`${icon('next','arrow')}${icon(ping===other?other.down?'heart':'paw':'flag')}${Math.max(1,Math.round(dist(p,ping)))}m`)
     }else v.track.hidden=true
   }else v.track.hidden=true
 }
 update(s){
   const g=this.g
   if(this.lead!==s.lead)this.mount(s)
   const cinematic=g.inFinale()
   this.layer.classList.toggle('cinematic',cinematic)
   if(cinematic)return
   const c=clock(s)
   html(this.time,`${icon(c.night?'moon':'sun')}<span>第 ${c.day} 天</span><b>${c.text}</b>`)
   for(const count of this.stocks){
     const value=s.bag[count.dataset.k]
     if(+count.textContent!==value){
       count.textContent=value
       count.parentElement.animate?.([{transform:'scale(1.26)'},{transform:'scale(1)'}],{duration:360})
     }
   }
   if(this.room)html(this.room,`${icon('signal')}${g.link.code} <small>${g.link.ping||'–'} ms</small>`)
   for(const v of this.views){
     if(!v)continue
     const p=s.players[v.i],b=g.ctrl.build[v.i],keys=g.ctrl.labels(v.i)
     for(const m of v.meters){
       m.bar.style.transform='scaleX('+clamp(p[m.key]/100,0,1)+')'
       m.el.classList.toggle('low',p[m.key]<26)
       if(m.key==='heat')m.el.classList.toggle('warm',!!p.hot)
       m.el.title=({food:'饱腹',hp:'生命',heat:'体温'}[m.key])+' '+Math.ceil(p[m.key])+'/100'
     }
     this.tools(v,keys,b)
     this.building(v,s,p,b,keys)
     this.updatePrompt(v,s,p,b,keys)
   }
   const m=mission(s)
   const signature=[m.step,m.title,m.hint,...Object.values(s.bag)].join('|')
   if(signature!==this.qCache){
     this.qCache=signature
     this.quest.innerHTML=`<button data-a="map" title="查看海岛地图">
      <span class="task-flag">${icon(m.step===5?'star':'flag')}</span>
      <span class="quest-copy"><b>${m.title}${m.cost?mats(s,m.cost,true):''}</b><small>${m.hint}</small></span>
      <em>${m.step<5?m.step+' / 4':icon('check')}</em></button>`
   }
   this.layer.classList.toggle('crafting',g.ctrl.build.some(Boolean))
   this.layer.classList.toggle('dark',c.night)
   this.first=false
 }
}
