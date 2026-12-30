'use strict';
const {icon:i,emblem,star,license,sprites,orrery,badges} = require('./art.cjs');
const {prompts,quotes} = require('../theme/content.cjs');
const nav=(id,icon,text,extra='')=>`<button class="nav-item ${id==='home'?'current':''}" data-open="${id}" title="${text}">${i(icon)}<span>${text}</span>${extra}</button>`;
const tiles=badges().map((artwork,idx)=>{
  const {name,hint}=prompts[idx];
  return `<button class="tile" data-prompt="${idx}">${artwork}<span><b>${name}</b><small>${hint}</small></span>${i('ArrowUpRight','tile-arrow')}</button>`;
}).join('');
const navContent = `
  <header class="identity"><button aria-label="返回启动台" data-action="home" class="wordmark">${emblem}<span>Codex</span></button>
    <button class="icon-btn" data-action="collapse" id="collapse" title="收起侧栏" aria-label="收起侧栏">${i('PanelLeft')}</button>
  </header>
  <nav aria-label="主导航">
    ${nav('home','SquarePen','新建任务','<span class="nav-flare">'+star+'</span>')}
    ${nav('library','BookOpen','指令库','<kbd id="shortcut">Ctrl K</kbd>')}
    ${nav('saved','Bookmark','草稿箱','<span class="count" id="count" hidden>0</span>')}
    <div class="nav-heading"><span>主题中心</span><div></div></div>
    ${nav('palette','Palette','主题配色')}
    ${nav('pet','PawPrint','龙娘桌宠')}
    ${nav('gallery','Images','壁纸画廊')}
    ${nav('studio','SlidersHorizontal','光影设置')}
  </nav>
  <div class="chart">${orrery()}</div>
  <section class="lower-nav">
    ${nav('guide','CircleHelp','安装指南',i('ChevronRight','nav-chevron'))}
    <button class="pilot" data-open="profile" title="查看群星档案"><span class="portrait"><span class="portrait-face"><img src="media/captain.webp" alt=""></span><span class="signal"></span></span>
      <span class="pilot-name"><b>群星</b><small>龙娘舰长</small></span>
      ${i('ChevronRight','nav-chevron')}
    </button>
  </section>`;
module.exports=function shell({css,js,data}){
  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="nebula">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#0a1024">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: file: blob:; media-src blob:; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<title>群星 · Codex 启动台</title>
<link rel="icon" href="media/emblem.svg" type="image/svg+xml">
<style>${css}</style>
</head>
<body>
${sprites()}
<div class="app">
  <aside id="sidebar" aria-label="侧栏">${navContent}</aside>
  <button class="scrim" aria-label="关闭侧栏" data-action="collapse" tabindex="-1"></button>
  <main id="main">
    <div id="scene" class="scene" aria-hidden="true">
      <img src="media/starlight.webp" alt="" fetchpriority="high" id="wall">
      <div id="local-scene" hidden></div>
      <div class="milky-way"></div>
      <div class="particles"></div>
      <div class="shooting-stars"><b></b><b></b><b></b><b></b></div>
    </div>
    <header class="topbar">
      <div class="brandline">
        <button class="icon-btn" id="showmenu" data-action="collapse" title="展开侧栏" aria-label="展开侧栏" aria-controls="sidebar">${i('Menu')}</button>
        <span class="sys-planet">${i('Orbit')}</span><span>群星</span>
        <span class="edition">QUNXING</span>
      </div>
      <div class="actions">
        <button id="buddy-tool" class="tool" data-open="buddy" aria-label="陪伴设置" title="陪伴设置">${i('PawPrint')}<span>陪伴设置</span></button>
        <div class="drop">
          <button id="tone" class="tool" title="切换配色" aria-label="切换配色" aria-expanded="false" aria-controls="tones" data-action="tones">
            <span class="swatches" aria-hidden="true"><b></b><b></b><b></b></span><span id="themeName">星夜紫</span>${i('ChevronDown')}
          </button>
          <div class="popup" id="tones" hidden></div>
        </div>
        <button class="tool get" data-open="download">${i('Download')}<span>获取主题</span></button>
      </div>
    </header>
    <div class="bridge">
      <section class="hero" aria-labelledby="welcome">
        <div class="welcome">
          <div class="overline">${star}<span>STELLAR COMMAND</span><span class="line"></span></div>
          <h1 id="welcome">欢迎回来，<span>指挥官</span></h1>
          <div class="saying"><span id="quote" aria-live="polite">${quotes[0]}</span><span class="heart" aria-hidden="true">♥</span>
            <button class="icon-btn refresh" data-action="quote" title="换一句问候" aria-label="换一句问候">${i('RefreshCw')}</button>
          </div>
        </div>
      </section>
      <section class="composer" aria-label="新任务">
        <span id="perch" aria-hidden="true"></span>
        <span class="ornament">${star}</span>
        <div class="input-wrap">
          <textarea rows="2" id="draft" placeholder="有什么任务要交给 Codex？" aria-label="输入任务" spellcheck="false"></textarea>
        </div>
        <div class="composer-tools">
          <div class="compose-left">
            <button class="icon-btn add" data-open="library" aria-label="添加指令" title="从指令库添加">${i('Plus')}</button>
            <button id="folder" class="path" data-open="directory" title="选择项目目录">${i('Folder')}<span>选择项目</span>${i('ChevronDown')}</button>
            <button id="focus-tool" class="path" data-open="timer" aria-label="专注计时" title="专注计时">${i('Timer')}<span>专注</span></button>
          </div>
          <div class="compose-right">
            <span id="char-count" hidden></span>
            <button class="icon-btn save" title="保存草稿" aria-label="保存草稿" data-action="save">${i('Bookmark')}</button>
            <button class="icon-btn" title="复制任务" aria-label="复制任务" data-action="copy-draft">${i('Copy')}</button>
            <button class="send" data-action="launch" id="launch" aria-label="在 Codex 桌面端打开任务" title="在 Codex 桌面端打开任务 (Ctrl + Enter)">${i('ArrowUp')}</button>
          </div>
        </div>
      </section>
      <section class="quick" aria-labelledby="quicktitle">
        <div class="section-heading"><h2 id="quicktitle">${star}快捷指令</h2><span class="rule"></span>
          <button class="link" data-open="library">全部指令${i('ChevronRight')}</button>
        </div>
        <div class="cards">${tiles}</div>
      </section>
      <div class="footnote"><span class="thin"></span>${i('Monitor')} <span>任务将在 Codex 桌面端打开，由你确认发送</span><span class="thin"></span></div>
    </div>
  </main>
</div>
<dialog id="sheet" aria-labelledby="panel-title">
  <input type="file" id="local-wall" hidden accept="image/jpeg,image/png,image/webp,video/mp4,video/webm">
  <div class="sheet-head"><div id="panel-title"></div><button autofocus class="icon-btn close" aria-label="关闭" data-action="close">${i('X')}</button></div>
  <div id="panel"></div>
</dialog>
<div id="toast" role="status" aria-live="polite" hidden></div>
<noscript>请启用 JavaScript 使用启动台。主题码也可在 theme 文件夹中直接打开。</noscript>
<script>const KIT=${JSON.stringify(data).replaceAll('<','\\u003c')};\n${js}</script>
<!--
${license.replaceAll('--','—')}
-->
</body></html>`;
};
