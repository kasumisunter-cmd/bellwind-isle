import {icon,wordmark} from './ink.js'
export const roundBtn=(a,i,tip,cls='')=>`<button class="circle ${cls}" data-a="${a}" title="${tip}" aria-label="${tip}">${icon(i)}</button>`
export function mainMenu(audio=true){
 return `<main class="cover">
 <div class="home-art">${wordmark()}
 <nav class="home-buttons">
 <button class="isle-btn main-action" data-a="solo">${icon('compass')}<strong>单人冒险</strong>${icon('next')}</button>
 <button class="isle-btn" data-a="online">${icon('online')}<strong>双人联机</strong>${icon('next')}</button>
 <button class="isle-btn" data-a="local">${icon('duo')}<strong>同屏双人</strong>${icon('next')}</button>
 </nav>
 </div>
 <aside class="home-options">
 ${roundBtn("help","help","冒险手册")}
 ${roundBtn("sound",audio?"volume":"mute","声音")}
 ${roundBtn("settings","settings","设置")}
 </aside></main>`
}
