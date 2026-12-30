'use strict';
const {icon:i,license,sprites}=require('../art.cjs');
const {sky,halo,logo,fave,seals}=require('./sky.cjs');
const {packs,tracks}=require('../../pet/catalog.cjs');
const {petArt}=require('../../pet/painted.cjs');
const {defs,viewBox}=require('../../pet/model.cjs');
const pill=(id,ico,title)=>`<button class="tool" id="${id}" type="button" title="${title}" aria-label="${title}">${i(ico)}</button>`;
const close=`<button class="tool close" type="button" aria-label="关闭">${i('X')}</button>`;
const escapeLicense=license.replaceAll('--','—');
function shell({css,bundle,script,custom,thumbs}){
 return `<!doctype html>
<html lang="zh-CN" data-sky="day" data-pack="4">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<title>群星 · Codex 桌宠</title>
<link rel="icon" href="${fave}">
<style>${css}
.thumb{background-image:url(data:image/webp;base64,${thumbs})}
</style>
</head>
<body>
<!-- Lucide icons
${escapeLicense} -->
${sprites()}
<div class="backdrop">${sky()}</div>
<header class="topbar">
  <h1>${logo}<span>群星桌宠</span><span class="wordmark">CODEX PETS</span></h1>
  <nav aria-label="常用工具">
    ${pill('light','Moon','切换到夜空')}
    <button class="soft help" id="help" aria-label="安装说明">${i('CircleHelp')}<span>安装说明</span></button>
    <a class="primary" id="all" href="Qunxing-Moe.zip" download>${i('Download')}<span>下载桌宠包</span></a>
  </nav>
</header>
<main>
  <section class="theatre" aria-label="互动预览">
    <div class="ground">
      ${halo()}
      <div class="float-shadow"></div>
      <button type="button" class="character" id="pat" aria-label="摸摸群星的头" title="点一下摸头，拖动调整位置">
        <svg viewBox="${viewBox}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          ${defs}
          <g id="live"></g>
        </svg>
      </button>
      <div class="speech" id="speech"><span>指挥官，等你好久啦！</span>${i('Heart')}</div>
      <div class="confetti" aria-hidden="true"></div>
    </div>
    <div class="player">
      <div class="bar" role="group" aria-label="播放控制">
        ${pill('previous','ChevronLeft','上一个动作')}
        ${pill('play','Pause','暂停')}
        ${pill('next','ChevronRight','下一个动作')}
        <div class="now">
          <b id="act" aria-live="polite">星尾轻摇</b>
          <span id="state">待机</span>
        </div>
        <button class="rate" id="native" aria-pressed="false" title="按 Codex 的帧数与时长循环预览">Codex 原速</button>
        <span class="divider"></span>
        ${pill('photo','Camera','保存当前动作的透明贴纸')}
        ${pill('pocket','PictureInPicture2','打开桌宠小窗')}
      </div>
      <p class="hint">${i('HandHeart')} 点一下摸头 · 拖动调整位置</p>
    </div>
  </section>
  <section class="album" aria-label="群星动作图鉴">
    <div class="album-title">
      <h2>${i('Sparkles')} 动作图鉴</h2>
      <button class="auto" role="switch" aria-checked="true" id="auto"><small id="round" aria-hidden="true">1 / 54</small>随机连播<span aria-hidden="true"></span></button>
    </div>
    <div class="atlas-controls">
     <div class="editions" role="group" aria-label="画风">
      <button id="animated" aria-pressed="true">${i('PawPrint')}精绘 <small>54</small></button>
      <button id="painted" aria-pressed="false">${i('Palette')}原画 <small>9</small></button>
     </div>
     <div class="sets" id="native-sets" role="group" aria-label="动作包">
      ${[4,5,0,1,2,3].map(j=>`<button type="button" data-flavour="${j}" aria-pressed="${j===4}">${seals[j]}${packs[j].name}</button>`).join('')}
     </div>
     <div id="art-note" hidden>${i('Sparkles')} 精绘立绘 · 星光特效</div>
    </div>
    <div class="grid" aria-label="选择动作" role="group">
      ${packs[4].actions.map(([name],r)=>`<button class="pose" data-pose="${r}" aria-pressed="${r===0}"><span aria-hidden="true" class="thumb" style="--x:4;--y:${r}"></span><span class="name">${name}</span><span class="pin">${i('Check')}</span></button>`).join('')}
    </div>
    <div class="actions">
      <button class="soft" id="random" title="立即随机换一个动作">${i('Dices')}换个动作</button>
      <button class="mix" id="mix">${i('WandSparkles')}混搭动作</button>
    </div>
  </section>
</main>
<dialog id="instructions" aria-labelledby="install-title">
  <div class="title"><h2 id="install-title">${i('PawPrint')}把群星带回桌面</h2>${close}</div>
  <div class="inner">
    <ol class="steps">
      <li><b>解压桌宠包</b><p>打开 <code>pet</code> 文件夹。原画版和六套精绘版可以同时保留，也可以只装喜欢的那一个。</p>
        <div class="pet-folders">${[...packs,petArt].map((o,k)=>`<div>${seals[k]||i('Palette')}${o.name} <code>${o.id}</code></div>`).join('')}</div>
      </li>
      <li><b>复制整个角色文件夹</b><p>放到对应系统的目录中。文件夹的下一层直接放 <code>pet.json</code> 和精灵图。自定义了 <code>CODEX_HOME</code> 时，使用其下的 <code>pets</code> 目录。</p>
        <div class="paths">
          <div>Windows <code>%USERPROFILE%\\.codex\\pets\\</code>${pill('copyWin','Copy','复制 Windows 路径')}</div>
          <div>macOS <code>~/.codex/pets/</code>${pill('copyMac','Copy','复制 macOS 路径')}</div>
        </div>
      </li>
      <li><b>在应用里唤醒她</b><p>打开「设置 → 桌宠（Pets）」刷新，选择「群星 · 星航」等角色，输入 <code>/pet</code> 显示或隐藏。图形终端可用 <code>/pets qunxing-star</code>。</p></li>
    </ol>
    <p class="note">图鉴和小窗可随机连播全部 54 个精绘动作，或单独轮播 9 张原画。点选动作会从它开始新一轮，关闭随机连播可循环当前动作。开启系统的减少动态效果后，点播放再开始。Codex 内每套桌宠按任务状态触发 9 个动作。</p>
    <a class="primary large" id="download-all" href="Qunxing-Moe.zip" download>${i('Download')}下载七套桌宠</a>
    <button class="soft large" id="got-it" hidden>知道啦</button>
  </div>
</dialog>
<dialog id="mixer" aria-labelledby="mix-title">
  <div class="title"><h2 id="mix-title">${i('WandSparkles')}混搭动作</h2>${close}</div>
  <div class="inner">
    <p>从精绘和原画中为 9 个状态各挑一个动作。点左边的小群星可以预览。</p>
    <div class="selector">
      <div class="mix-list">
       ${tracks.map(([state],row)=>`<div class="mix-row">
         <button class="peek" type="button" aria-label="预览${state}动作" data-peek="${row}"><span class="thumb"></span></button>
         <span>${state}</span>
         <select data-slot="${row}" aria-label="${state}的动作"></select>
         ${i('ChevronDown')}
       </div>`).join('')}
      </div>
    </div>
    <div class="mix-foot">
      <button id="reset" class="soft">${i('RotateCw')}恢复推荐</button>
      <button id="export" class="primary">${i('Download')}导出混搭包</button>
    </div>
    <div class="meter" hidden><progress value="0" max="57"></progress><span role="status"></span></div>
    <p class="note" id="mix-hint">导出在本机完成，按目标状态重新取帧。解压后把 <code>qunxing-mix</code> 放入 <code>pets</code> 即可。已有同名桌宠时请先备份。</p>
  </div>
</dialog>
<div class="toast" role="status" hidden></div>
<script>
(()=>{'use strict';
${bundle}
${custom}
${script}
})();
</script>
</body>
</html>`;
}
module.exports=shell;
