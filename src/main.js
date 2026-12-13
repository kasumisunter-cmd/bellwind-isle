import {init} from './game.js'
init().catch(e=>{
 console.error(e)
 window.failed=String(e.message)
 const boot=document.getElementById('boot')
 if(boot)boot.innerHTML='<div class="loading"><strong>海风暂时停了</strong><small>请使用最新的 Chrome 或 Edge 并开启硬件加速。<br>确认已完整解压游戏，然后刷新重试。</small></div>'
})
