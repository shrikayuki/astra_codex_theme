'use strict';
const $ = selector=>document.querySelector(selector);
const $$ = selector=>[...document.querySelectorAll(selector)];
const i = (name,cls='')=>'<svg class="icon '+cls+'" aria-hidden="true"><use href="#i-'+name+'"></use></svg>';
const esc = value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const {colors,prompts,art,quotes,tracks,packs,petArt,nativeCodes}=KIT;
const offline=location.protocol==='file:'||document.documentElement.hasAttribute('data-local-kit');
const isMac=/Mac|iPhone|iPad/.test(navigator.platform);
const small=matchMedia('(max-width:880px)');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const dialog=$('#sheet'), panel=$('#panel'), input=$('#draft');
const prefs={
  get(k,fallback){try{return JSON.parse(localStorage.getItem('qunxing:v1:'+k))??fallback}catch{return fallback}},
  set(k,v){try{localStorage.setItem('qunxing:v1:'+k,JSON.stringify(v));return true}catch{return false}}
};
const findById=(items,id)=>items.find(x=>x.id===id) || items[0];
let theme=findById(colors,prefs.get('tone','nebula'));
const coverPacks={captain:'qunxing-star',hug:'qunxing-hug',momo:'qunxing-momo',sweet:'qunxing-sweet',dream:'qunxing-dream',cruise:'qunxing-orbit'};
const coverForPack=pack=>art.find(a=>coverPacks[a.id]===pack.id);
const portrait=id=>id==='astral'||Object.hasOwn(coverPacks,id);
let picture=findById(art,prefs.get('picture','moonrise'));
let platform=prefs.get('platform',isMac?'macOS':'Windows');
if(!['macOS','Windows'].includes(platform)) platform='Windows';
let drafts=prefs.get('saved',[]);
if(!Array.isArray(drafts))drafts=[];
drafts=drafts.filter(d=>d && typeof d.text==='string' && typeof d.time==='number' && Number.isFinite(d.time));
let cwd='', quote=0, sheetName='', guideTab='native', trackIndex=0, petPaused=reduce.matches;
let toastTimer, petTimer;
// The local wallpaper and material editor is attached by studio.js.
let studio=null;
function notify(text){
  const node=$('#toast');
  (dialog.open?dialog:document.body).append(node);
  node.hidden=false;
  node.textContent=text;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>node.hidden=true,2850);
}
function showScene(id){
  const scene=$('#scene');
  scene.dataset.pic=id;
  scene.toggleAttribute('data-portrait',portrait(id));
}
function setPicture(pic){
  picture=pic;
  $('#wall').src='media/'+pic.id+'.webp';
  showScene(pic.id);
  studio?.useBuiltIn();
}
function swatches(c) {
  return `<span class="swatches" style="--accent:${c.accent};--skill:${c.semanticColors.skill};--secondary:${c.secondary}" aria-hidden="true"><b></b><b></b><b></b></span>`;
}
function applyTheme(t){
  theme=t;
  const root=document.documentElement;
  root.dataset.theme=t.id;
  for(const [key,val] of Object.entries({...t,...t.semanticColors})){
    if(typeof val==='string'&&(val.startsWith('#')||val.startsWith('rgba'))) root.style.setProperty('--'+key,val);
  }
  $('meta[name=theme-color]').content=t.surface;
  $('#themeName').textContent=t.name;
  $('#tones').innerHTML=colors.map(c=>`<button data-theme-id="${c.id}" aria-pressed="${c===theme}">${swatches(c)}${c.name}${c===theme?i('Check'):''}</button>`).join('')+
    `<button data-open="studio">${i('SlidersHorizontal')}光影设置</button><button data-open="palette">${i('Palette')}查看配色与主题码</button>`;
  studio?.sync();
}
function tones(state){
  $('#tones').hidden=!state;
  $('#tone').setAttribute('aria-expanded',String(state));
}
function menu(state){
  document.body.classList.toggle('menu-open',state);
  $('#main').inert=state;
  $('#showmenu').setAttribute('aria-expanded',String(state));
  if(state)$('#sidebar .wordmark').focus({preventScroll:true});
}
function collapse(){
  if(small.matches){
    if(document.body.classList.contains('menu-open')){menu(false);$('#showmenu').focus()}
    else menu(true);
  }else{
    const compact=document.documentElement.classList.toggle('compact');
    prefs.set('compact',compact);
    $(compact?'#showmenu':'#collapse').focus();
  }
}
function updatePath(){
  $('#folder span').textContent=cwd?cwd.split(/[\\/]/).filter(Boolean).at(-1)||cwd:'选择项目';
  $('#folder').title=cwd || '选择项目目录';
}
function updateCount(){
  $('#count').textContent=drafts.length;
  $('#count').hidden=!drafts.length;
}
function updateInput(){
  input.style.height='auto';
  input.style.height=Math.min(input.scrollHeight+2,Math.max(128,window.innerHeight*.25))+'px';
  const count=$('#char-count');
  count.hidden=!input.value;
  count.textContent=Array.from(input.value).length.toLocaleString('zh-CN')+' 字';
  const saved=drafts.some(x=>x.text===input.value.trim());
  $('.save').innerHTML=i(saved?'BookmarkCheck':'Bookmark');
  $('.save').title=saved?'此任务已保存':'保存草稿';
  $('.save').classList.toggle('marked',saved);
}
function setInput(value){
  input.value=value;
  input.focus({preventScroll:true});
  input.setSelectionRange(value.length,value.length);
  updateInput();
  input.scrollTop=input.scrollHeight;
  if(input.getBoundingClientRect().bottom>innerHeight-50)
    input.scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'});
}
function insert(value){
  dialog.close();menu(false);
  const prev=input.value.trimEnd();
  setInput(prev?prev+'\n\n'+value:value);
}
function storeDraft(){
  const value=input.value.trim();
  if(!value){input.focus();notify('请先输入任务内容。');return false;}
  if(drafts.some(d=>d.text===value)){notify('这条任务已在草稿箱里。');return true}
  const proposed=[{time:Date.now(),text:value},...drafts];
  if(!prefs.set('saved',proposed)){
    notify('浏览器无法写入本地存储，请复制任务以免丢失。');return false;
  }
  drafts=proposed;updateCount();updateInput();notify('草稿已保存到本机。');return true;
}
async function copy(value,ok='已复制'){
  if(!value){input.focus();notify('请先输入任务内容。');return false;}
  try{
    await navigator.clipboard.writeText(value);
  }catch{
    const box=document.createElement('textarea');
    box.className='copy-buffer';box.value=value;box.readOnly=true;
    const previous=document.activeElement;
    (dialog.open?dialog:document.body).append(box);box.focus();box.select();
    let result=false;
    try{result=document.execCommand('copy')}catch{}
    box.remove();
    previous?.focus({preventScroll:true});
    if(!result){
      show('copy','手动复制','Copy',`<p>浏览器限制了剪贴板访问，请选中下方全部内容复制。</p><textarea class="manual" readonly>${esc(value)}</textarea>`);
      $('.manual').select();return false;
    }
  }
  notify(ok);return true;
}
function urlForPrompt(value){
  const items=[];
  if(value)items.push('prompt='+encodeURIComponent(value));
  if(cwd)items.push('path='+encodeURIComponent(cwd));
  return 'codex://threads/new'+(items.length?'?'+items.join('&'):'');
}
function openNative(url){
  const a=document.createElement('a');
  a.href=url;
  a.rel='noreferrer';document.body.append(a);a.click();a.remove();
}
function launch(){
  const value=input.value.trim();
  if(!value){input.focus();notify('输入任务或点选下方快捷指令。');return;}
  const url=urlForPrompt(value);
  const long=url.length>1900;
  if(!long)openNative(url);
  show('launch','在 Codex 中继续','ArrowUpRight',
    `<p>${long?'任务较长，建议复制后粘贴到 Codex，避免系统截断链接。':'请在浏览器提示中选择打开 Codex。核对项目和任务后，在桌面端确认发送。若未弹出应用，也可以复制任务后手动粘贴。'}</p>
    <div class="quote-box">${esc(value)}</div>
    <div class="end"><button class="sub-btn" data-action="copy-draft">${i('Copy')}复制任务</button>
    <a class="primary" href="${esc(long?urlForPrompt(''):url)}">${i('ArrowUpRight')}${long?'新建对话':'重新打开'}</a></div>`);
}
function show(name,title,glyph,content){
  sheetName=name;
  clearTimeout(petTimer);
  $('#toast').hidden=true;
  tones(false);
  if(small.matches)menu(false);
  $('#panel-title').innerHTML=i(glyph)+'<h2>'+esc(title)+'</h2>';
  dialog.dataset.sheet=name;
  panel.innerHTML=content;
  panel.scrollTop=0;
  if(!dialog.open)dialog.showModal();
  if(name==='library') $('#search').focus();
  else if(name==='directory') $('#cwd').focus();
  else if(document.activeElement===document.body||!dialog.contains(document.activeElement))$('.close').focus();
}
function btn(label,icon,attrs,cls='sub-btn'){
  return '<button class="'+cls+'" '+attrs+'>'+i(icon)+label+'</button>';
}
function download(file,label,cls='sub-btn'){
  return `<a class="${cls}" download href="${file}">${i('Download')}${label}</a>`;
}
function library(){
  show('library','指令库','BookOpen',`
    <div class="searchbox">${i('Search')}<input type="search" id="search" placeholder="搜索指令、用途或分类" autocomplete="off" aria-label="搜索指令"></div>
    <div class="prompts" id="results"></div><p class="small">点选一条指令填入任务框，已有的文字会保留。</p>`);
  search('');
}
function search(term) {
  let n=0;
  const html=prompts.map(({name,hint,category,text},idx)=>{
    if(![name,hint,category,text].join(' ').includes(term.trim()))return '';
    n++;
    return `<button data-prompt="${idx}"><span class="tag">${category}</span><span class="rows"><b>${name}</b><small>${hint}</small></span>${i('Plus')}</button>`;
  }).join('');
  $('#results').innerHTML=n?html:'<p class="empty">没有找到匹配的指令，换个关键词试试。</p>';
}
function saved(){
  if(!drafts.length){
    show('saved','草稿箱','Bookmark',`<div class="empty">${i('Bookmark')}<h3>还没有保存的草稿</h3>
    <p>写好任务后，点输入框里的书签图标，随时回来继续。</p><button class="sub-btn" data-action="focus">编写任务</button></div>`);
    return;
  }
  show('saved','草稿箱','Bookmark',`<p>草稿仅保存在当前浏览器。点选一条即可添加到输入框。</p>
    <div class="drafts">${drafts.map((d,idx)=>`<div class="draft-item"><button data-load="${idx}"><small>${new Date(d.time).toLocaleString('zh-CN',{hour12:false})}</small><span>${esc(d.text)}</span></button>
        <button data-delete="${idx}" aria-label="删除第 ${idx+1} 条草稿" class="icon-btn">${i('Trash2')}</button></div>`).join('')}</div>`);
}
function directory(){
  show('directory','选择项目','FolderOpen',`
    <p>填写运行 Codex 的电脑上的项目绝对路径。也可以留空，到桌面端再选择。</p>
    <label class="field" for="cwd">本地项目目录</label>
    <input class="text-field" id="cwd" type="text" placeholder="${platform==='Windows'?'D:&#92;Projects&#92;my-app':'/Users/me/Projects/my-app'}" value="${esc(cwd)}" autocomplete="off" spellcheck="false">
    <p class="small" id="path-msg" role="status">启动台不会读取目录。路径只保留到本页刷新。</p>
    <div class="end"><button class="sub-btn" data-action="reset-path">清空路径</button><button class="primary" data-action="use-path">确定</button></div>`);
}
function confirmDirectory(){
  const value=$('#cwd').value.trim().replace(/^"(.+)"$/,'$1');
  if(value && !/^(?:[A-Za-z]:[\\/]|\/(?!\/))/.test(value)){
    $('#path-msg').textContent='请填写本机绝对路径，例如 D:\\Projects\\my-app 或 /Users/me/Projects/my-app。';
    $('#path-msg').classList.add('error');$('#cwd').focus();return;
  }
  cwd=value;updatePath();dialog.close();input.focus();
}
function osSelect(){
  return `<div class="seg" aria-label="系统">${['Windows','macOS'].map(os=>`<button data-platform="${os}" aria-pressed="${os===platform}">${os}</button>`).join('')}</div>`;
}
function variant(t=theme){return t.variant==='dark'?'深色':'浅色'}
function pickers(){
  return '<div class="tints">'+colors.map(t=>
    `<button data-theme-id="${t.id}" aria-pressed="${t===theme}" title="${variant(t)}主题">${swatches(t)}${t.name}${t===theme?i('Check'):''}</button>`).join('')+'</div>';
}
function nativeGuide(){
  return `<p>复制整行主题码，进入 Codex 的 <b>设置 → 外观 → ${variant()}主题 → 导入</b>，粘贴并确认。将外观切换到${variant()}即可看到效果。</p>`;
}
function nativeButtons(){
  return `<div class="end">
    ${download('theme/'+platform+'/qunxing-'+theme.id+'.txt','保存 TXT')}
    ${btn('复制主题码','Copy','data-action="copy-theme"','primary')}
  </div>`;
}
function palette(){
  const t=theme;
  const chips=[['背景',t.surface],['正文',t.ink],['强调',t.accent],['技能',t.semanticColors.skill],['新增',t.semanticColors.diffAdded],['删除',t.semanticColors.diffRemoved]];
  show('palette','主题配色','Palette',`
    ${pickers()}
    <div class="code-demo">
      <div class="file-tab">${i('FileCode2')} navigator.ts <span>${t.codeThemeId}</span></div>
      <pre><span class="kw">const</span> navigator = <span class="str">"群星"</span>
<span class="kw">function</span> <span class="fn">engage</span>() {
<span class="removed">-   return "STANDBY"</span>
<span class="added">+   return "ONLINE"</span>
}</pre>
    </div>
    <div class="color-chips">${chips.map(([label,hex])=>`<button data-color="${hex}" title="复制 ${hex}"><span style="background:${hex}"></span><small>${label}</small><code>${hex}</code></button>`).join('')}</div>
    <div class="split-title"><h3>导入桌面配色</h3>${osSelect()}</div>
    ${nativeGuide()}
    <p class="small">原生主题码包含配色、字体和代码高亮。要让龙娘壁纸和桌宠随 Codex 出现，请在「壁纸画廊」下载 Windows 自动陪伴包。</p>
    ${nativeButtons()}`);
}
let galleryOffset=0,expandedArt=0;
function applyArtButton(a,idx){
  const current=a===picture&&!studio?.active();
  return `<button class="sub-btn" data-wall="${idx}" aria-pressed="${current}">${current?i('Check')+'当前背景':'设为背景'}</button>`;
}
function photo(a,idx){
  const pack=packs.findIndex(p=>p.id===coverPacks[a.id]);
  const label=pack<0?a.name:packs[pack].name;
  const preview=pack<0?'':`<button class="icon-btn" data-outfit="${pack}" title="预览${label}桌宠" aria-label="预览${label}桌宠">${i('PawPrint')}</button>`;
  return `<div class="photo" data-art="${a.id}">
    <button class="photo-art" data-image="${idx}" aria-label="放大${a.name}"><img src="media/${a.id}.webp" alt="${a.name}">${i('Maximize2')}</button>
    <div class="photo-meta"><div class="rows"><b>${label}</b><small>${a.size}</small></div>
      <a class="icon-btn" title="下载原图 · ${a.size}" aria-label="下载${a.name}原图" download href="wallpapers/${a.id}.png">${i('Download')}</a></div>
    <div class="photo-actions">${applyArtButton(a,idx)}${preview}</div>
  </div>`;
}
function gallery(){
  const restore=sheetName==='fullArt';
  const group=isPortrait=>art.flatMap((item,idx)=>portrait(item.id)===isPortrait?[idx]:[])
    .sort((a,b)=>Number(art[b].id==='moonrise')-Number(art[a].id==='moonrise'))
    .map(idx=>photo(art[idx],idx)).join('');
  show('gallery','壁纸画廊','Images',`
    ${desktopPack()}
    <div id="user-wallpaper"></div>
    <div class="split-title"><h3>星海壁纸</h3><small>原尺寸 PNG</small></div>
    <div class="gallery wide-gallery">${group(false)}</div>
    <div class="split-title"><h3>舰长立绘</h3><small>透明 PNG · 点击爪印预览桌宠</small></div>
    <div class="gallery portrait-gallery">${group(true)}</div>
    <p class="small">立绘设为背景时会配上星空。下载的 PNG 保留原始尺寸和透明区域。</p>`);
  studio?.galleryControls();
  if(restore){
    panel.scrollTop=galleryOffset;
    $('#panel [data-image="'+expandedArt+'"]')?.focus({preventScroll:true});
  }
}
function fullArt(idx){
  const a=art[idx],isPortrait=portrait(a.id);
  expandedArt=idx;galleryOffset=panel.scrollTop;
  show('fullArt',a.name,'Image',`
    <div class="art-frame${isPortrait?' art-transparent':''}"><img id="zoom" src="wallpapers/${a.id}.png" alt="${a.name}"></div>
    <div class="end photo-links">
      <small>${isPortrait?'透明 ':''}PNG · ${a.size}</small>
      ${btn('返回画廊','ChevronLeft','data-open="gallery"')}${applyArtButton(a,idx)}${download('wallpapers/'+a.id+'.png','下载 PNG','primary')}
    </div>`);
}
function profile(){
  show('profile','舰长档案','Gem',`<section class="bio"><img src="media/captain.webp" alt="群星身穿紫白色舰长制服，手举一枚星光卡挥手问好">
    <div><span class="caption">CAPTAIN · 01</span>
      <h3>群星</h3><p>银发、弯角、星星眼，发间系着一枚银色绳结。小舰长群星随身带着一张星光卡，最喜欢趴在输入框边陪你写代码。</p>
      <blockquote>“今天的额度，也要全部用完哦 ♥”</blockquote>
      <div class="buttons">${btn('查看桌宠','PawPrint','data-open="pet"')}${download('wallpapers/captain.png','保存立绘')}</div>
    </div></section>`);
}
function splitPath(value){
  return esc(value).replace(/([\\/])/g,'$1<wbr>');
}
const starIndex=Math.max(0,packs.findIndex(p=>p.id==='qunxing-star'));
const versionOrder=packs.map((pack,j)=>({pack,j})).sort((a,b)=>{
  const order=p=>p.id==='qunxing-star'?0:p.id==='qunxing-hug'?1:2;
  return order(a.pack)-order(b.pack);
});
let petVersion=starIndex,painted=false;
const currentPack=()=>painted?petArt:packs[petVersion];
const roomLink=()=>painted?'qunxing.html#art-'+trackIndex:'qunxing.html#action-'+(petVersion*9+trackIndex);
function petChoices(){
  const edition=petArt?`<div class="seg pet-editions" role="group" aria-label="桌宠画法">
    <button data-edition="native" aria-pressed="${!painted}">${i('PawPrint')}精绘 <small>${packs.length} 套 · ${packs.length*9} 动作</small></button>
    <button data-edition="painted" aria-pressed="${painted}">${i('Palette')}原画 <small>${petArt.actions.length} 幅 · 星光特效</small></button>
  </div>`:'';
  if(painted)return edition+`<p class="pet-art-note">${esc(petArt.description)}</p>`;
  return edition+`<div class="seg pet-sets" role="group" aria-label="选择桌宠">
    ${versionOrder.map(({pack:p,j})=>{
      const cover=coverForPack(p);
      return `<button data-pet-set="${j}" aria-pressed="${petVersion===j}">${cover?`<img src="media/${cover.id}.webp" alt="">`:''}${p.name}</button>`;
    }).join('')}
  </div>`;
}
function packButtons(){
  const pack=currentPack();
  if(offline)return download('pet/'+pack.id+'/spritesheet.webp','保存精灵表','primary');
  return painted?download(pack.id+'.zip','下载原画版','primary'):
    download(pack.id+'.zip','下载这一套')+download('Qunxing-Moe.zip','下载桌宠合集','primary');
}
function petPath(){
  const base=platform==='Windows'?'%USERPROFILE%\\.codex\\pets\\':'~/.codex/pets/';
  return base+currentPack().id;
}
function desktopPack(){
  return `<div class="guide-entry qx-roaming"><b>Windows 自动陪伴 · 固定完整星轨</b>
    <p>解压后双击 <code>Qunxing.exe</code> →「鲜明」→「固定完整星轨」。只想随窗显示可选「开启自动陪伴」。</p>
    <p>选「登录预开并打开 Codex」，以后登录 Windows 时会打开带完整星轨的原版 Codex。进程还在就点原图标切回，彻底退出后点桌面「Codex · 群星」重开。普通窗口在前台时可用随窗壁纸。龙娘随机播放 54 个精绘动作。</p>
    <div class="buttons">${['x64','arm64'].map(arch=>`<a class="sub-btn" rel="noopener noreferrer" target="_blank" href="${KIT.release}/Qunxing-Windows-${arch}.zip">${i('Download')}Windows ${arch==='x64'?'x64':'ARM64'}</a>`).join('')}</div>
    <details><summary>登录启动、显示状态与内嵌模式</summary>
      <p>请先保存工作，完全退出商店版 Codex，再设置内嵌。选「只建桌面入口并打开」可避免登录预开。两种方式都能在「更多设置」取消固定内嵌。</p>
      <p>「登录预开」会加当前用户启动项。「开启自动陪伴」仅让群星登录时随窗待命。「仅本次」不会新增快捷方式。点托盘图标查看状态，「关闭自动陪伴」可移除启动项。输入 <code>/pet</code> 可隐藏 Codex 自带桌宠。</p>
      <p>内嵌使用高权限的本机 Electron 私有调试管道。退出时先正常关闭 Codex，再退出群星。若手动从原图标冷启动，先用随窗模式，退出后再从新入口打开即可。</p>
    </details></div>`;
}
function petPanel(){
  const pack=currentPack();
  const display='群星 · '+pack.name;
  show('pet','群星 · 龙娘桌宠','PawPrint',`
    ${petChoices()}
    <div class="pet-stage">
      <div class="pet-sprite" id="mascot" role="img" style="background-image:url('pet/${pack.id}/spritesheet.webp')" aria-label="${display}桌宠动画"></div>
      <a class="room-link" href="${roomLink()}" rel="noopener" target="_blank">${i('Sparkles')}${painted?'原画欣赏':'互动与混搭'}${i('ArrowUpRight')}</a>
      <button class="icon-btn pause" data-action="pause" aria-label="暂停动画">${i('Pause')}</button>
    </div>
    <div class="track-grid">${pack.actions.map(([name],idx)=>`<button data-track="${idx}" title="${tracks[idx][0]}" aria-pressed="${idx===trackIndex}">${name}</button>`).join('')}</div>
    <div class="end pack-links">${btn('安装说明','CircleHelp','data-guide="pet"')}${packButtons()}</div>
    <p class="small">上方是 Codex 原生桌宠，每套有 9 个状态。在 Windows 上想让一只龙娘随机播放 54 个精绘动作，请点「安装说明」下载自动陪伴包。</p>
    <div class="split-title"><h3>添加到 Codex</h3>${osSelect()}</div>
    <p>把 <code>${pack.id}</code> 文件夹放到 <code>pets</code> 里。在 <b>设置 → 桌宠（Pets）</b> 刷新并选「${display}」，输入 <code>/pet</code> 显示她。</p>
    <div class="path-sample"><code>${splitPath(petPath())}</code><button data-action="copy-path" class="icon-btn" aria-label="复制桌宠路径">${i('Copy')}</button></div>`);
  playTrack();
}
function playTrack(){
  clearTimeout(petTimer);
  $('.room-link').setAttribute('href',roomLink());
  const btn=$('.pause');
  btn.innerHTML=i(petPaused?'Play':'Pause');
  btn.setAttribute('aria-label',petPaused?'播放动画':'暂停动画');
  const times=tracks[trackIndex].slice(1);
  let index=0;
  function frame(){
    if(!dialog.open||sheetName!=='pet')return;
    $('#mascot').style.backgroundPosition=(-192*index)+'px '+(-208*trackIndex)+'px';
    const duration=times[index];
    index=(index+1)%times.length;
    if(!petPaused)petTimer=setTimeout(frame,duration);
  }
  frame();
}
function guide(){
  const petDir=platform==='Windows'?'%USERPROFILE%\\.codex\\':'~/.codex/';
  const tabs={native:'原生配色',skin:'立绘皮肤',pet:'桌宠',cli:'终端',home:'启动台'};
  const content={
    native:`
      <h3>使用 Codex 自带的外观设置</h3>
      <p>可以先分享或导出原来的配色，方便恢复。选择本机系统和喜欢的主题，字体会随系统调整。</p>
      ${pickers()}${nativeGuide()}${nativeButtons()}
      <p class="small">导入只替换对应模式的外观。若当前版本没有「导入」，请在外观里手动填写配色页的颜色值。Windows 自动陪伴包同时包含壁纸和桌宠，见「立绘皮肤」。</p>`,
    skin:`
      ${desktopPack()}
      <h3>导入第三方主题管理器</h3>
      <p>下面是两个第三方主题管理器的素材包。任选与你现有工具匹配的格式，不需要同时安装。没有这些工具时可以直接用本地启动台欣赏完整画面。</p>
      <div class="guide-entry"><b>Codex Skin Switcher</b><p>在主题库中选「导入主题包」，选择下方 ZIP，再选「应用」。包内含横幅、背景、立绘和预览。</p>
      ${download('skins/Qunxing-Skin-Switcher.zip','Skin Switcher 包')}</div>
      <div class="guide-entry"><b>Codex Themes Desktop · macOS</b><p>先解压 ZIP，然后在 My Themes 中导入包含 theme.json 和 background.jpg 的 qunxing 文件夹，点击 Apply。</p>
      ${download('skins/Qunxing-Dream-Skin.zip','Dream Skin 包')}</div>
      <p class="small">两种工具都独立于 Codex，运行时需要访问本地应用调试接口。请先评估工具权限和版本兼容性。需要恢复时，在管理器中选择恢复原生外观。</p>`,
    pet:`
      ${desktopPack()}
      <h3>添加九状态原生桌宠</h3>
      <ol><li>${offline?'打开素材包的 pet 文件夹。':'解压后打开 pet 文件夹。单套包解压后直接得到角色目录。'}</li>
      <li>把喜欢的角色文件夹（例如 <code>${currentPack().id}</code>）放到 <code>${petDir}pets</code> 里。若设置了 <code>CODEX_HOME</code>，请使用该位置的 pets 目录。已有同名目录时先备份。</li>
      <li>最终应有 <code>${petPath()}</code>，其中直接包含 <code>pet.json</code> 和 <code>spritesheet.webp</code>。</li>
      <li>在桌面端的 <b>设置 → 桌宠（Pets）</b> 中刷新，选择对应版本的群星。输入 <code>/pet</code> 即可显示或隐藏。若没有该功能，请确认应用版本和工作区设置。</li></ol>
      <div class="end">${btn('预览动作','Play','data-open="pet"')}${offline?'':painted?download(petArt.id+'.zip','下载原画版','primary'):download('Qunxing-Moe.zip','下载桌宠合集','primary')}</div>`,
    cli:`
      <h3>Codex CLI 语法主题</h3>
      <ol><li>从终端包的 <code>themes</code> 中复制喜欢的 .tmTheme 文件到 <code>${petDir}themes</code>。自定义了 <code>CODEX_HOME</code> 时，请使用该目录里的 themes。</li>
      <li>重开 Codex CLI，输入 <code>/theme</code> 并选择 <code>qunxing-${theme.id}</code>。</li>
      <li>语法主题控制代码和差异显示。终端背景可选用壁纸画廊的「静默星环」。素材包还附 Windows Terminal 配色和 iTerm2 色板。</li></ol>
      <div class="end">${download('terminal/themes/qunxing-'+theme.id+'.tmTheme','保存'+theme.name,'sub-btn')}${offline?'':download('Qunxing-CLI.zip','下载终端包','primary')}</div>`,
    home:`
      <h3>离线使用启动台</h3>
      <p>把素材包解压到本机，保留目录结构，双击 <code>index.html</code>。在启动台中可以切换背景、试配色、选择指令、整理草稿。</p>
      <p>在「光影设置」调整壁纸亮度和玻璃质感。进入「壁纸画廊」可导入本地图片或静音循环视频。点输入框下方的计时器，选择时长即可专注。</p>
      <p>填写任务后点上箭头，或按 <kbd>${isMac?'⌘':'Ctrl'} + Enter</kbd>，通过 <code>codex://</code> 链接把内容预填到桌面端。请在桌面端确认并发送。遇到浏览器限制时直接复制任务。</p>
      <p>点书签保存的草稿与外观偏好只写入本机浏览器。请避免在任务中粘贴密钥等机密信息。启动台不会连接项目仓库，也不会替你执行指令。</p>
      <p class="small">这里的布局和快捷指令属于独立启动台。在 Windows 上，壁纸和桌宠可通过「立绘皮肤」里的自动陪伴包一起启用。</p>`
  };
  const body=content[guideTab];
  show('guide','安装指南','CircleHelp',`
    <div class="seg tabs">${Object.entries(tabs).map(([key,label])=>`<button data-guide="${key}" aria-pressed="${key===guideTab}">${label}</button>`).join('')}</div>
    ${['native','cli','pet'].includes(guideTab)?osSelect():''}
    <section class="guide">${body}</section>
    <div class="end guide-foot"><a class="sub-btn" href="codex://settings">${i('ExternalLink')}打开 Codex 设置</a>${btn('获取主题','Download','data-open="download"')}</div>`);
}
function featuredPack(isArt){
  const pack=isArt?petArt:packs[starIndex];
  const action=isArt?'art-preview':'star-preview';
  return `<div class="qx-companion-pack">
    <button class="qx-pack-preview" data-action="${action}" title="预览${pack.name}桌宠">
      <img src="media/${isArt?'hug':'captain'}.webp" alt="">
      <span class="rows"><b>群星 · ${pack.name} ${i('Play')}</b><small>${isArt?'9 幅立绘 · 星光特效':'精绘 · 9 个任务状态'}</small></span>
    </button>
    ${offline?btn('添加桌宠','PawPrint','data-action="'+action+'"'):download(pack.id+'.zip','下载'+pack.name)}
  </div>`;
}
function downloadPanel(){
  show('download','获取主题','Download',`
    <div class="pack-banner">
      <div><span class="caption">QUNXING</span><h3>群星</h3><p><span>${colors.length} 套配色 · ${art.length} 幅画</span><span>${packs.length} 套精绘${petArt?' · 1 套原画':''}</span></p></div>
      ${offline?btn('安装指南','BookOpen','data-open="guide"','primary'):download('Qunxing-Codex.zip','下载素材包','primary')}
    </div>
    ${desktopPack()}
    <div class="qx-featured">${featuredPack(false)}${petArt?featuredPack(true):''}</div>
    <div class="split-title"><h3>原生主题码</h3>${osSelect()}</div>
    ${pickers()}
    ${nativeGuide()}
    ${nativeButtons()}
    <p class="small">素材包包含独立启动台、原生桌宠、主题码和插画。想让群星随 Codex 自动出现，请选上方 Windows 版。</p>
    <div class="get-links">
      <button data-guide="skin">${i('Images')}立绘皮肤${i('ChevronRight')}</button>
      <button data-open="pet">${i('PawPrint')}群星桌宠${i('ChevronRight')}</button>
      <button data-guide="cli">${i('Terminal')}终端主题${i('ChevronRight')}</button>
    </div>`);
}
function newDraft(){
  menu(false);
  if(!input.value.trim()||drafts.some(d=>d.text===input.value.trim())){setInput('');return}
  show('new','新建任务','SquarePen',`<p>输入框中有尚未保存的任务。可以先存入本地草稿箱。</p>
    <div class="end"><button class="sub-btn" data-action="discard">直接清空</button>
    <button class="primary" data-action="stash">保存并新建</button></div>`);
}
const panels={home:newDraft,saved,library,palette,download:downloadPanel,guide:()=>{guideTab='native';guide()},pet:petPanel,profile,gallery,directory};
const actions={
  home:()=>{menu(false);scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'})},
  collapse,tones:()=>tones($('#tones').hidden),
  close:()=>dialog.close(),
  focus:()=>{dialog.close();input.focus()},
  quote:()=>{
    quote=(quote+1)%quotes.length;
    $('#quote').textContent=quotes[quote];$('.heart').hidden=quote>1;
  },
  'star-preview':()=>{painted=false;petVersion=starIndex;trackIndex=0;petPanel()},
  'art-preview':()=>{if(petArt){painted=true;trackIndex=0;petPanel()}},
  save:storeDraft,
  discard:()=>{dialog.close();setInput('')},
  stash:()=>{if(storeDraft()){dialog.close();setInput('');notify('原任务已存入草稿箱。')}},
  'copy-draft':()=>copy(input.value.trim(),'已复制任务。'),
  launch,
  'copy-theme':()=>copy(nativeCodes[platform][theme.id],'已复制「'+theme.name+'」，请在外观的'+variant()+'主题中导入。'),
  'use-path':confirmDirectory,
  'reset-path':()=>{cwd='';updatePath();dialog.close()},
  'copy-path':()=>copy(petPath(),'已复制桌宠目录。'),
  pause:()=>{
    petPaused=!petPaused;
    if(!petPaused){playTrack();return}
    clearTimeout(petTimer);
    $('.pause').innerHTML=i('Play');
    $('.pause').setAttribute('aria-label','播放动画');
  }
};
function rerender(selector){
  if(!dialog.open)return;
  const y=panel.scrollTop;
  if(sheetName==='guide')guide();else panels[sheetName]?.();
  panel.scrollTop=y;
  $(selector)?.focus({preventScroll:true});
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!event.target.closest('.drop'))tones(false);
  if(!button)return;
  const d=button.dataset;
  if(d.open){panels[d.open]?.();return}
  if(d.action){actions[d.action]?.();return}
  if(d.guide){guideTab=d.guide;guide();return}
  if(d.themeId){
    applyTheme(findById(colors,d.themeId));prefs.set('tone',theme.id);tones(false);
    if(dialog.open)rerender('#panel [data-theme-id="'+d.themeId+'"]');else $('#tone').focus();
    return;
  }
  if(d.platform){
    platform=d.platform;prefs.set('platform',platform);
    rerender('#panel [data-platform="'+platform+'"]');return;
  }
  if(d.prompt!==undefined){insert(prompts[Number(d.prompt)].text);return}
  if(d.color){copy(d.color,'已复制 '+d.color);return}
  if(d.load!==undefined){insert(drafts[Number(d.load)].text);return}
  if(d.delete!==undefined){
    const idx=Number(d.delete);
    show('remove','删除这条草稿？','Trash2',`<div class="quote-box">${esc(drafts[idx].text)}</div>
      <div class="end"><button class="sub-btn" data-open="saved">取消</button><button class="danger sub-btn" data-confirm-delete="${idx}">删除草稿</button></div>`);
    return;
  }
  if(d.confirmDelete!==undefined){
    const next=drafts.filter((dft,idx)=>idx!==Number(d.confirmDelete));
    if(!prefs.set('saved',next)){notify('本地存储不可用，草稿未删除。');return}
    drafts=next;updateCount();updateInput();saved();notify('已删除草稿。');return;
  }
  if(d.wall!==undefined){
    setPicture(art[Number(d.wall)]);prefs.set('picture',picture.id);
    dialog.close();notify('已切换到「'+picture.name+'」。');return;
  }
  if(d.image!==undefined){fullArt(Number(d.image));return;}
  if(d.edition){
    painted=Boolean(petArt&&d.edition==='painted');trackIndex=0;
    rerender('#panel [data-edition="'+d.edition+'"]');return;
  }
  if(d.outfit!==undefined){
    painted=false;petVersion=Number(d.outfit);trackIndex=0;petPanel();return;
  }
  if(d.petSet!==undefined){
    painted=false;petVersion=Number(d.petSet);trackIndex=0;
    rerender('[data-pet-set="'+petVersion+'"]');return;
  }
  if(d.track!==undefined){
    trackIndex=Number(d.track);petPaused=false;
    $$('[data-track]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    playTrack();
  }
});
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const b=dialog.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
});
dialog.addEventListener('close',()=>{
  if(dialog.open)return;
  clearTimeout(petTimer);sheetName='';panel.replaceChildren();
  if(dialog.contains($('#toast')))$('#toast').hidden=true;
});
document.addEventListener('input',e=>{
  if(e.target===input)updateInput();
  if(e.target.id==='search')search(e.target.value);
});
document.addEventListener('keydown',e=>{
  if(e.isComposing||$('#buddy-dialog[open]'))return;
  if(dialog.open){
    if(e.key==='Enter'&&e.target.id==='cwd'){e.preventDefault();confirmDirectory()}
    return;
  }
  if(e.key==='Escape'){
    if(!$('#tones').hidden){tones(false);$('#tone').focus()}
    else if(document.body.classList.contains('menu-open'))collapse();
  }else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();library();
  }else if(e.target===input&&(e.metaKey||e.ctrlKey)&&e.key==='Enter'){
    e.preventDefault();launch();
  }else if(e.target===input&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'){
    e.preventDefault();storeDraft();
  }
});
document.addEventListener('focusin',e=>{if(!e.target.closest('.drop'))tones(false)});
function viewportChanged(){
  menu(false);
  $('#collapse').setAttribute('aria-label',small.matches?'关闭侧栏':'收起侧栏');
}
small.addEventListener('change',viewportChanged);
viewportChanged();
if(prefs.get('compact',false))document.documentElement.classList.add('compact');
if(isMac){$('#shortcut').textContent='⌘ K';$('#launch').title='在 Codex 桌面端打开任务 (⌘ + Enter)'}
function sparkles(){
  let seed=347;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  $('.particles').innerHTML=Array.from({length:49},()=>`<i style="top:${(rng()*83).toFixed(1)}%;left:${(rng()*56).toFixed(1)}%;--w:${(.4+1.45*rng()).toFixed(1)}px;--delay:-${(6*rng()).toFixed(2)}s"></i>`).join('');
}
sparkles();applyTheme(theme);setPicture(picture);updateCount();updatePath();updateInput();
