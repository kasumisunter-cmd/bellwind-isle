// Original pen-and-ink UI symbols. These are vector controls, not game geometry.
const outline={
 paw:'<path fill="currentColor" stroke="none" d="M4 17c0-2 3-7 8-7s8 5 8 7c0 4-5 2-8 2s-8 2-8-2"/><g fill="currentColor" stroke="none"><ellipse cx="3" cy="10" rx="2.1" ry="2.8" transform="rotate(-23 3 10)"/><ellipse cx="9" cy="6" rx="2.3" ry="3.2"/><ellipse cx="15" cy="6" rx="2.3" ry="3.2"/><ellipse cx="21" cy="10" rx="2.1" ry="2.8" transform="rotate(23 21 10)"/></g>',
 compass:'<circle cx="12" cy="12" r="9.1"/><path d="m16 7-2.2 6.4L7.5 17l2.6-7.1z" fill="currentColor"/><path d="M12 1v2M12 21v2M1 12h2m18 0h2"/>',
 duo:'<circle cx="8.3" cy="8.1" r="3.6"/><path d="M1.8 19c0-4 2-6.4 6.5-6.4s6.4 2.4 6.4 6.4zM15 4.7a3.5 3.5 0 0 1 0 6.9m2.2 1.6a5.6 5.6 0 0 1 5 5.8H18"/>',
 online:'<circle cx="12" cy="12" r="9.2"/><path d="M3 12h18M12 3a12.8 12.8 0 0 1 0 18 12.8 12.8 0 0 1 0-18z"/>',
 arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
 next:'<path d="m9 6 6 6-6 6" stroke-width="3.3"/>',
 prev:'<path d="m15 6-6 6 6 6" stroke-width="3.3"/>',
 back:'<path d="m10 6-6 6 6 6M4 12h16"/>',
 close:'<path d="m6 6 12 12M6 18 18 6" stroke-width="3"/>',
 check:'<path d="m4 13 5 5L20 6" stroke-width="3"/>',
 play:'<path d="m7 4 13 8-13 8z" fill="currentColor"/>',
 pad:'<path d="M8 6h8q4 0 5 6l1 5q0 5-6 0l-1-1H9l-1 1q-6 5-6 0l1-5q1-6 5-6Z"/><path d="M6 11h4m-2-2v4m7-2h.1m2-2h.1" stroke-width="2.1"/>',
 help:'<path d="M12 7Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 2v13M5 9l3 .5M5 13l3 .5m8-4 3-.5m-3 4.5 3-.5"/>',
 settings:'<path d="M10 2h4l.8 2.4 2 .9 2.3-1.1 2.2 3.5-1.9 1.9v3.8l1.9 1.9-2.2 3.5-2.3-1.1-2 .9L14 21h-4l-.8-2.4-2-.9-2.3 1.1-2.2-3.5 1.9-1.9V9.6L2.7 7.7l2.2-3.5 2.3 1.1 2-.9z"/><circle cx="12" cy="11.5" r="3"/>',
 volume:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M16 8q3 4 0 8m3-11q6 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="m16 10 5 5m-5 0 5-5"/>',
 menu:'<path d="M5 6h14M5 12h14M5 18h14" stroke-width="2.7"/>',
 home:'<path d="m2 11 10-8 10 8m-17-1v10h5v-6h4v6h5V10"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 5q0-2-2-2H5Q3 3 3 5v9q0 2 2 2"/>',
 signal:'<path d="M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0"/><circle cx="12" cy="20" r="1" fill="currentColor"/>',
 map:'<path d="m2 5 7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16m6-14v16"/>',
 backpack:'<path d="M7 21H5q-2 0-2-3V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9q0 3-2 3H7ZM9 4V2h6v2M7 9h10M7 20v-6h10v6"/>',
 hammer:'<path d="m6 6 4-4 10 6-5 6-4-4zM9 9l-7 9 3 3 8-10m3-3 2-2 4 4-4 5-2-2"/>',
 rotate:'<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
 flag:'<path d="M5 22V4q4-3 8-1t8 0v11q-4 2-8 0t-8 1"/>',
 plus:'<path d="M5 12h14M12 5v14" stroke-width="3"/>',
 link:'<path d="m10 6 1-1q4-4 8 0t0 8l-1 1M6 10l-1 1q-4 4 0 8t8 0l1-1m-6-2 8-8"/>',
 bell:'<path d="M5 12q0-7 7-7t7 7l2 5H3zM12 5V2m-2 18q2 3 4 0"/>',
 star:'<path d="m12 2 2.6 6.7 7.4.6-5.7 4.7 1.7 7-6-3.9L6 21l1.7-7L2 9.3l7.4-.6z" fill="currentColor"/>',
 pin:'<path d="M12 22Q4 14 4 9a8 8 0 1 1 16 0q0 5-8 13Z"/><circle cx="12" cy="9" r="3"/>',
 eye:'<path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/>',
 save:'<path d="M4 3h13l4 4v14H3V3zM7 3v6h9V3M7 21v-8h10v8"/>',
 exit:'<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
 restore:'<path d="M4 9a8.6 8.6 0 1 1 .3 7M4 3v6h6"/>',
 full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
}
const painted={
 wood:'<g stroke="#7c3e22" stroke-width="1.3"><path fill="#c97432" d="m3 6 13-4q6 0 6 7L9 14Z"/><ellipse fill="#ffcd77" cx="6" cy="10" rx="4.4" ry="4.8"/><path fill="#d27a34" d="m6 14 12-5q5 0 5 7l-12 6z"/><circle cx="9.5" cy="17" r="4.6" fill="#ffe29b"/><circle cx="9.5" cy="17" r="1.65" fill="#f3a551"/><path d="m14 14 6-2M11 6l6-2" stroke="#ffe194"/></g>',
 stone:'<g stroke="#414c56" stroke-width="1.25"><path d="m2 15 5-10 7-2 5 5 3 9-8 4-11-2z" fill="#90a3b2"/><path fill="#d6e0df" d="m2 15 5-10 7-2 5 5-8 2-5 6z"/><path d="m6 16 7 1 6-9m-6 9 1 4" fill="none"/></g>',
 food:'<g stroke="#793337" stroke-width="1.35"><path d="M13 7Q10-1 4 3q1 6 9 4 6 3 8-5-7-1-8 5" fill="#85c94d"/><circle fill="#f74b50" cx="7" cy="13" r="5.2"/><circle fill="#db1f47" cx="16" cy="12" r="5.4"/><circle fill="#fe5d50" cx="12" cy="17" r="5.3"/><path d="M5 11h1m4 4h1m4-5h1" stroke="white" stroke-width="2"/></g>',
 crystal:'<g stroke-width="1.16" stroke="#265493"><path d="M4 9 14 1l6 6-2 10-9 6-6-6z" fill="#3b9aec"/><path d="M4 9l6 2 10-4-6-6z" fill="#86fbff"/><path d="m10 11-1 12 9-6 2-10z" fill="#6aeaff"/><path d="m12 13 5-2" stroke="white"/></g>',
 heart:'<path d="M12 21C-7 9 7-2 12 7 17-2 31 9 12 21Z" fill="#fc6358" stroke="#8b3533" stroke-width="1.6"/><path d="M6 9q0-2 2-2" stroke="#ffd7ac" stroke-width="2.4"/>',
 sun:'<g stroke="#e58119" stroke-width="1.7" fill="#ffd248"><path d="m12 1 2 4 5-1-.2 5L23 12l-4.2 2 .2 6-5-1-2 4-2-4-5 1 .3-5L1 12l4.3-3L5 4l5 1z"/><circle cx="12" cy="12" r="5.4" fill="#fff38d"/></g>',
 moon:'<path fill="#ffec9c" stroke="#c77e33" stroke-width="1.5" d="M19 17Q6 16 10 2C-7 7 5 32 19 17z"/><path fill="#fff" stroke="none" d="m18 3 1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>',
 heat:'<path d="M12 22C-3 20 8 8 10 2q6 2 6 9l3-4c6 7 2 15-7 15" fill="#ff7936" stroke="#933826" stroke-width="1.4"/><path d="M12 21q-8-3 1-10 8 9-1 10" fill="#ffde52" stroke="none"/>',
 hunger:'<g transform="rotate(37 12 12)" stroke-width="1.56" stroke="#87442b"><path fill="#fff0c9" d="M10 10v7c-6 2 1 7 2 4 1 3 8-2 2-4v-7z"/><path d="M10 16Q1 13 6 6q6-8 12 0 5 7-4 10z" fill="#ed8b33"/><path d="M8 8q0-2 3-3" stroke="#ffe691"/></g>',
 fish:'<g stroke="#215575" stroke-width="1.6"><path d="M2 12q5-10 14-3l6-5-2 8 2 8-6-5Q7 22 2 12Z" fill="#55d6d0"/><circle cx="7" cy="11" r="1"/><path d="M11 9q3 3 0 6"/></g>'
}
export function icon(name,extra=''){
 return `<svg class="icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${outline[name]||painted[name]||outline.paw}</svg>`
}
export function wordmark(){
 const strokes=`<g transform="translate(-4 0) rotate(-7 119 130) scale(.969 1)"><path d="M47 192Q66 165 66 125L66 77Q66 68 75 68L164 68Q174 68 174 78V149Q175 180 190 192L199 161M90 95Q118 119 149 163M151 94Q126 144 87 174"/></g>
 <g transform="translate(4 0) rotate(-3 282 130) scale(.976 1)"><path d="M233 50 212 90M223 71h36M219 108h38M209 139h52M234 111l-2 77 28-18M269 110Q296 88 311 54Q330 87 354 99M303 107l11 11M277 136h63l-27 36M289 160l37 30"/></g>
 <g transform="translate(7 0) rotate(5 440 131)"><path d="M379 99v64l49-5V98M404 73v105M459 59l-7 59h63l-4 58q-1 22-29 15M462 78h47M444 150h42"/></g>`
 const dot=(x,y,s=1)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0-17Q2-2 14 0Q2 2 0 17Q-2 2-14 0Q-2-2 0-17" fill="#fff49a" stroke="#fffbe3" stroke-width="3"/>`
 return `<svg class="wordmark" viewBox="0 0 560 305" role="img" aria-label="风铃屿 Bellwind Isle">
 <defs>
   <linearGradient id="sunpaper" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#fffef1"/><stop offset="1" stop-color="#ffeb98"/></linearGradient>
   <linearGradient id="bellglint" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="#fff896"/><stop offset=".53" stop-color="#ffc33d"/><stop offset="1" stop-color="#f57c1e"/></linearGradient>
 </defs>
 <g stroke-linecap="round" stroke-linejoin="round">
 <g transform="translate(0 11)" fill="none">
 <g stroke="#fff6ce" stroke-width="45">${strokes}</g><g stroke="#113f4d" stroke-width="39" transform="translate(0 3)">${strokes}</g>
 <g stroke="#207479" stroke-width="30">${strokes}</g>
 </g>
 <g fill="none">
 <g stroke="#175564" stroke-width="36">${strokes}</g>
 <g stroke="#efa643" stroke-width="21" transform="translate(0 4)">${strokes}</g>
 <g stroke="url(#sunpaper)" stroke-width="18.91">${strokes}</g></g>
 <g transform="translate(183 28) rotate(16)" stroke="#154c57" stroke-width="4.7">
 <path fill="#52bb86" d="M-3 1Q-23-20-48-6q15 23 45 7"/><path fill="#8ddd64" d="M-3 1q17-29 37-24Q28-2-3 1"/>
 <path fill="none" d="M-5-2q-7-1-23-4M-1-1l16-10" stroke-width="3.3"/>
 <circle cy="5" r="7" fill="#ffd541"/>
 <path d="M-2 28v27" fill="none"/><path d="M-9 48q13 5 23 0L7 81l-19-7Z" fill="#f85b38"/>
 <circle cy="38" r="8" fill="#ed7625"/><path d="M-26 35q5-5 8-17c4-17 29-17 34 0q4 12 8 17z" fill="url(#bellglint)"/>
 <path d="M-10 20q1-6 6-6" stroke="#fff8c5" stroke-width="5" fill="none"/>
 <path d="M-27 36h52" stroke="#ffd649" stroke-width="4.2"/></g>
 ${dot(35,61,1.15)}${dot(529,53,.86)}${dot(339,22,.63)}${dot(536,185,.72)}
 <g transform="translate(280 252) rotate(-2)" stroke="#184454" stroke-width="5.3">
 <path fill="#d54b30" d="M-133-15q-40 2-78-7l17 26-19 21q53 11 81 2zM133-15q40 2 78-7L194 4l19 21q-53 11-81 2z"/>
 <path d="m-162 14 26 15 16-28zm324 0-26 15-16-28z" fill="#9e3e30"/>
 <path fill="#fa673d" d="M-165-34Q0-48 165-34l-4 50q-162-10-322 0z"/>
 <path d="M-157-27Q0-39 157-27" fill="none" stroke="#ffa779" stroke-width="3"/>
 <text y="1" fill="#fffee2" stroke="none" font-family="Trebuchet MS,Arial,sans-serif" text-anchor="middle" font-size="24" font-weight="900" letter-spacing="3.9">BELLWIND ISLE</text>
 <g fill="#ffe585" stroke="none"><circle cx="-135" cy="-8" r="4.3"/><circle cx="135" cy="-8" r="4.3"/></g></g></g></svg>`
}
