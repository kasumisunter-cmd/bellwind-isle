import {icon} from './ink.js'
import {roundBtn} from './menu.js'
import {portrait,pic,keycap,mats} from './hud.js'
import {isFile} from './link.js'
import {names} from './isle.js'
import {chart} from './chart.js'
import {clock,mission,LIGHT,BRIDGE} from './rules.js'
const sizeClasses={map:'large',help:'large',settings:'medium',victory:'medium'}
export function lineBtn(a,i,t,primary=false,ex=''){
 return `<button data-a="${a}" class="isle-btn ${primary?'main-action':''}" ${ex}>${icon(i)}${t}</button>`
}
function shell(head,emblem,body,close=true,size=''){
 return `<section class="modal paper ${size}" role="dialog" aria-modal="true" aria-label="${head}" data-clickable>
    <header>${icon(emblem)}<h2>${head}</h2>${close?roundBtn('back','close','返回','corner'):''}</header>
    <div class="modal-body">${body}</div>
  </section>`
}
const hint=t=>`<p class="muted">${t}</p>`
const primary=(a,i,t)=>lineBtn(a,i,t,true)
function book(g){
 const net=g.world?.mode==='online'
 const rows=[
 ['移动','W A S D','方向键','左摇杆'],['采集 / 互动','长按 E','长按回车','长按 A'],['建造 / 放置','B / E','P / 回车','X / A'],
 ['旋转 / 拆除','R / 长按 X','L / 长按 K','RB / LT'],['进食 / 呼唤','F / Q','O / I','Y / ↑'],
 ['奔跑 / 跳跃','左 Shift / 空格','右 Shift / 斜杠','RT / B']
 ]
 return shell('冒险手册','help',`<div class="help-wrap">
   <div class="instructions">
     <h3>一起让灯塔亮起来</h3>
     <p>${icon('wood')} <b>采集</b> 靠近树木、石头和红莓丛，按住互动键直到进度条填满。两人一起采集会更快。</p>
     <p>${icon('heat')} <b>扎营</b> 先建营火，再搭帐篷。选中图纸后移动选址，预览变绿即可放置。拆除会返还材料。</p>
     <p>${icon('hunger')} <b>过夜</b> 吃东西恢复饱腹，靠近营火或帐篷取暖。用食物煮汤，火弱了用木材添柴。队友倒下时靠近救援。</p>
     <p>${icon('crystal')} <b>点灯</b> 到北岸用 8 木材、5 石料修桥。带上 4 月晶和 3 木材，在灯塔前一起长按互动。</p>
   </div>
   <div class="control-notes">
    <h3>操作指南</h3>
    <table><thead><tr><th>动作</th><th>主键位</th><th>同屏 2P</th><th>手柄</th></tr></thead>
     <tbody>${rows.map(r=>'<tr>'+r.map(it=>'<td>'+it+'</td>').join('')+'</tr>').join('')}</tbody></table>
    <p>${keycap('M')} 地图　${keycap('Esc')} 菜单　${keycap('Tab')} 单人换角色</p>
    ${hint('联机两端都用主键位。滚轮调节镜头远近，鼠标可点击手册和长按互动。单个手柄在同屏模式控制 2P。')}
   </div></div><footer>${primary('back','check','知道了')}</footer>`,true,'large')
}
function online(g){
 const choice=g.prefer
 const cards=[0,1].map(i=>`<button class="pick-friend ${choice===i?'picked':''}" data-a="role" data-i="${i}" aria-pressed="${choice===i}">${portrait(g,i)}<b>${names[i]}</b>${choice===i?icon('check'):''}</button>`).join('')
 const create=isFile?`<div class="how-host">
   <h3>用电脑创建房间</h3>
   <p>双击游戏文件夹中的 <b>启动联机.cmd</b>。在自动打开的网页中建立房间，然后把邀请链接发给伙伴。</p>
   ${hint('主机建议使用 Node.js 22.14 或更高版本。伙伴在同一网络中用浏览器打开链接即可。')}
   </div>
   <div class="divider-label">已有邀请链接</div>
   <form id="invite-form"><input id="addr" required type="url" placeholder="粘贴 http://…/?room=…" autocomplete="off" aria-label="邀请链接">${lineBtn('go-url','link','加入',true,'type="submit"')}</form>`:`
   <p class="intro">选一位岛民，另一位留给伙伴。</p>
   <div class="roles">${cards}</div>
   ${primary('create','plus','创建房间')}
   <div class="divider-label">加入伙伴的岛</div>
   <form id="join-form"><input id="room" required type="text" maxlength="5" placeholder="五位房间码" spellcheck="false" autocomplete="off" aria-label="房间码" value="${g.pendingCode||''}">${lineBtn('join','link','加入',false,'type="submit"')}</form>
   ${hint('使用同一主机地址时，可直接输入房间码。')}`
 return shell('双人联机','online',create+'<div class="form-error" role="alert"></div>')
}
function invite(g,paired=false){
 const link=g.link
 const urls=link.host.urls?.length?link.host.urls:[location.origin]
 const slot=link.slot
 return shell(paired?'邀请与连接':'等待伙伴上岛','signal',`
   <div class="team-row">${portrait(g,slot)}
    <div class="room-sign"><small>房间码</small><strong>${link.code}</strong></div>
    ${paired?portrait(g,1-slot):'<span class="empty-slot">'+icon('plus')+'</span>'}
   </div>
   <p class="intro">你是${names[slot]}，伙伴将扮演${names[1-slot]}。</p>
   <div class="share">
   ${urls.slice(0,5).map((v,j)=>`<div class="inv-link"><input aria-label="邀请链接 ${j+1}" value="${link.invite(j)}" readonly>${roundBtn('copy','copy','复制邀请链接').replace('data-a=',`data-index="${j}" data-a=`)}</div>`).join('')}
   <div id="copy-message" role="status"></div>
   </div>
   ${hint(link.host.local&&!link.host.lan?'当前服务只允许本机连接。要让其他设备加入，请运行启动联机.cmd。':'让伙伴在同一局域网打开邀请链接。联机期间保留主机窗口，双方都能看到左右分屏。')}
   ${paired?primary('back','check','返回'):lineBtn('leave','back','离开房间')}`,paired)
}
function settings(g){
 const opt=g.prefs
 const toggle=(label,key)=>`<button data-a="option" data-key="${key}" role="switch" aria-checked="${opt[key]}" class="setting-row"><span>${label}</span><i class="switch ${opt[key]?'yes':''}"></i></button>`
 return shell('游戏设置','settings',`
   <div class="setting-row"><span>画面质量</span>
   <div class="options">${['省电','均衡','精细'].map((name,i)=>`<button data-a="quality" data-index="${i}" class="${opt.quality===i?'active':''}">${name}</button>`).join('')}</div></div>
   ${toggle('背景音乐','music')}${toggle('环境和动作音效','effects')}${toggle('镜头微动','motion')}
   <div class="setting-row"><span>游戏镜头</span><div class="options">${['近','标准','远'].map((name,i)=>`<button data-a="zoom" data-index="${i}" class="${Math.abs(g.view.zoom-[.82,1,1.239][i])<.09?'active':''}">${name}</button>`).join('')}</div></div>
   <footer>${lineBtn('full','full',document.fullscreenElement?'退出全屏':'全屏')}${primary('back','check','完成')}</footer>`,true,'medium')
}
export function page(g,name){
 const s=g.world
 if(name==='map')return shell('风铃屿海图','map',chart(s),true,'large map-modal')
 if(name==='settings')return settings(g)
 if(name==='help')return book(g)
 if(name==='online')return online(g)
 if(name==='room')return invite(g)
 if(name==='invite')return invite(g,true)
 if(name==='connecting'||name==='reconnect')return shell(name==='reconnect'?'正在重连':'正在靠岸','online',
   '<p class="intro">正在连接岛屿主机…</p>'+lineBtn('leave','back','取消连接'),false)
 if(name==='peer')return shell('伙伴暂时离开','duo',`
   <p>游戏进度已暂停。伙伴重新连上后，两边会一起继续。</p>
   ${g.link.code?`<strong class="code">${g.link.code}</strong>`:''}
   ${lineBtn('invite','copy','查看邀请链接')}${lineBtn('leave','exit','回到标题')}`,false)
 if(name==='wait')return shell('伙伴暂停了游戏','duo','<p class="intro">等伙伴合上手册后继续冒险。</p>'+lineBtn('leave','exit','退出房间'),false)
 if(name==='failed')return shell('没有连上主机','signal',`
   <p class="intro">${g.failure||'请检查主机地址或房间码。'}</p>
   ${primary('try-again','restore','重新连接')}${lineBtn('leave','back','回到标题')}`,false)
 if(name==='pause'){
   const local=s.mode!=='online'
   return shell('冒险暂停','paw',`
    ${hint(local?'进度自动保存在当前浏览器。':'双方已暂停，伙伴会等你回来。')}
    ${primary('back','play','继续冒险')}
    <div class="pairs">
      ${lineBtn('map','map','海岛地图')}${lineBtn('help','help','冒险手册')}
      ${lineBtn('settings','settings','设置')}${lineBtn('rescue','flag','回到营地')}
    </div>
    ${local?'':lineBtn('invite','link','房间与邀请')}
    ${lineBtn('ask-leave','exit',local?'保存并返回标题':'离开房间')}`)
 }
 if(name==='ask-leave')return shell('离开联机房间','online',`
   <p>伙伴将暂停等待。联机进度保留在主机内存里，两人都主动离开或关闭服务后，房间会结束。</p>
   <footer>${primary('back','play','留下')}${lineBtn('leave','exit','离开')}</footer>`)
 if(name==='save'){
   const save=g.saved
   return shell(g.pendingMode==='solo'?'单人冒险':'同屏双人','save',`<div class="save-preview">
     ${portrait(g,0)}${portrait(g,1)}
     <div><b>第 ${clock(save).day} 天　${clock(save).text}</b><small>${mission(save).title}</small></div>
    </div>
    ${primary('continue','play','继续上次冒险')}
    ${lineBtn('fresh','plus','重新开始')}`)
 }
 if(name==='fresh')return shell('开启新冒险','restore',`<p>将替换当前模式的本地存档，其他模式的存档不受影响。</p>
    <footer>${primary('back','back','返回')}${lineBtn('new','plus','新建存档')}</footer>`)
 if(name==='victory')return shell('风铃重响','star',`
    <div class="win-art">${pic(g,'Mikan')}${pic(g,'Beacon')}${pic(g,'Toffee')}</div>
    <p class="intro">海上的船又能看见归途了。<br>柚子和太妃，在岛上安了家。</p>
    <div class="scores"><b>第 ${Math.floor((s.winTime*24/312+9)/24)+1} 天</b><b>采集 ${s.counts.picked} 次</b><b>建造 ${s.counts.built} 次</b></div>
    ${primary('back','play','继续建设小岛')}`,false,'medium')
 return ''
}
