'use strict';
// Uses the public Codex skin DOM conventions on synthetic static content.
// No installed client, user profile, credentials, or renderer code is loaded.
const {app,BrowserWindow,protocol,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(__dirname,'../test-results/wallpaper');
fs.mkdirSync(out,{recursive:true});
const fixture=fs.readFileSync(path.join(__dirname,'wallpaper-fixture.html'),'utf8');
const baseStyle=fixture.match(/<style>([\s\S]+?)<\/style>/)[1];
const documentHTML=fixture.replace(/<style>[\s\S]+?<\/style>/,'<link href="app://-/fixture.css" rel="stylesheet">');
const pending=documentHTML.replace(/<main\b[\s\S]*?<\/main>/,'<template id="pending-chat">$&</template>');
app.enableSandbox();
// A resident client can stay alive between its last closed chat window and
// the next launch from its usual icon.
app.on('window-all-closed',()=>{});
app.commandLine.appendSwitch('force-prefers-reduced-motion');
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true}}]);
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
app.whenReady().then(async()=>{
  const ses=session.fromPartition('fixture',{cache:false});
  ses.webRequest.onBeforeRequest(({url},reply)=>reply({cancel:!url.startsWith('app://-/')&&!url.startsWith('data:')}));
  ses.protocol.handle('app',req=>req.url==='app://-/fixture.css'
    ? new Response(baseStyle,{headers:{'Content-Type':'text/css'}})
    : new Response(req.url.endsWith('?pending')?pending:documentHTML,{headers:{'Content-Type':'text/html; charset=UTF-8',
    'Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src data:; script-src 'none'; connect-src 'none'"}}));
  const make=()=>new BrowserWindow({width:1440,height:900,show:true,enableLargerThanScreen:true,frame:false,
    webPreferences:{session:ses,backgroundThrottling:false,sandbox:true,nodeIntegration:false,contextIsolation:true}});
  let win=make(),wc=win.webContents;
  const evaluate=s=>wc.executeJavaScript(s);
  const state=()=>evaluate(`(() => {
    const root=document.querySelector("main,[data-layout=current]"),css=getComputedStyle(root);
    const editor=document.querySelector("textarea"),box=editor.getBoundingClientRect();
    return {image:css.backgroundImage.includes('data:image/webp;base64,'),level:css.getPropertyValue('--qx-shade').trim(),
      size:css.backgroundSize,rect:[box.left,box.top,box.width,box.height],input:editor.value,
      vw:innerWidth,vh:innerHeight,elem:document.elementFromPoint(box.left+15,box.top+13)?.tagName,hit:document.elementFromPoint(box.left+15,box.top+13)===editor};
  })()`);
  const expect=async(fn,description)=>{
    for(let i=0;i<100;i++){if(await fn())return;await wait(75)}
    throw Error(description+' '+JSON.stringify(await state()));
  };
  const capture=async name=>{
    await evaluate("document.fonts.ready.then(()=>true)");
    await wait(220);
    const screen=await wc.capturePage();
    assert(!screen.isEmpty());
    fs.writeFileSync(path.join(out,name+'.png'),screen.toPNG());
    // Sample a patch of the dragon's hair and eyes to the right of the
    // messages. A flat color or an opaque covering layer cannot pass this.
    const {width,height}=screen.getSize();
    const left=Math.floor(width*.86);
    if(width===1440)assert(left>await evaluate("document.querySelector('section').getBoundingClientRect().right"),'Sample overlaps a message');
    const pixels=screen.crop({x:left,y:Math.floor(height*.11),
      width:Math.floor(width*.13),height:Math.floor(height*.28)}).resize({width:48,height:48}).toBitmap();
    const values=[];
    for(let i=0;i<pixels.length;i+=4)values.push((pixels[i]+pixels[i+1]+pixels[i+2])/3);
    return values;
  };
  const compareArt=(actual,reference,mode)=>{
    assert.equal(actual.length,reference.length);
    const delta=actual.reduce((sum,x,i)=>sum+Math.abs(x-reference[i]),0)/actual.length;
    assert(delta<3,mode+' wallpaper differs from the uncovered reference ('+delta.toFixed(2)+')');
    assert(Math.max(...actual)-Math.min(...actual)>35,mode+' wallpaper is obscured');
  };
  // Match paint on the actual controls. A selector miss must fail even if
  // the parent still contains the correct custom properties.
  const orbit=()=>evaluate(`(() => {
    const bg=selector=>getComputedStyle(document.querySelector(selector)).backgroundImage;
    return Object.entries({
      sidebar:'.app-shell-left-panel', current:'[aria-current="page"]', title:'.app-header-tint',
      user:'article:first-of-type', assistant:'article:last-of-type', code:'pre',
      composer:'footer > :first-child', send:'button[type="submit"]'
    }).filter(([,sel])=>bg(sel).includes('linear-gradient')).map(([name])=>name);
  })()`);
  const painted=['sidebar','current','title','user','assistant','code','composer','send'];
  const center=selector=>evaluate(`(() => {
    const node=document.querySelector(${JSON.stringify(selector)}),box=node.getBoundingClientRect();
    const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
    if(!box.width || !box.height || !node.contains(document.elementFromPoint(x,y)))throw Error("Control obscured: "+node.outerHTML.slice(0,72));
    return {x,y};
  })()`);
  const checkControls=async()=>{
    assert((await state()).hit);
    await center('button[type="submit"]');
    await center('button[aria-label="添加"]');
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  };
  const verifyDecorations=async()=>{
    assert.deepEqual(await orbit(),painted);
    assert.deepEqual(await evaluate(`(() => {
      const css=sel=>getComputedStyle(document.querySelector(sel));
      const vectors=['.app-shell-left-panel','[aria-current="page"]','.app-header-tint','footer > :first-child'];
      return [
        vectors.every(sel=>css(sel).backgroundImage.includes('data:image/svg+xml')),
        css('article:first-of-type').borderBottomRightRadius==='4px',
        css('article:last-of-type').borderBottomRightRadius==='15px',
        css('article:first-of-type').backgroundImage!==css('article:last-of-type').backgroundImage
      ];
    })()`),[true,true,true,true]);
    await checkControls();
  };
  const overlayExclusions=async()=>{
    assert.deepEqual(await evaluate(`(() => {
      const send=document.querySelector('button[type="submit"]');
      const test=(parent,role,button)=>{
        const layer=document.createElement('div');
        layer.setAttribute('role',role);layer.append(button);document.querySelector(parent).append(layer);
        const clean=getComputedStyle(button).backgroundImage==='none'&&getComputedStyle(button).boxShadow==='none';
        layer.remove();return clean;
      };
      const menu=test('aside','menu',document.querySelector('[aria-current="page"]').cloneNode(true));
      const modal=test('footer > :first-child','dialog',send.cloneNode(true));
      send.disabled=true;
      const disabled=getComputedStyle(send).backgroundImage==='none';
      send.disabled=false;
      return [menu,modal,disabled];
    })()`),[true,true,true]);
  };
  await win.loadURL('app://-/index.html');
  await expect(async()=>(await state()).image,'Missing background');
  const start=await state();
  assert.equal(start.vw,1440);assert.equal(start.vh,900);
  assert.deepEqual(await evaluate(`(async()=>{
    const img=new Image();
    img.src=getComputedStyle(document.querySelector("main")).getPropertyValue("--qx-image").trim().slice(5,-2);
    await img.decode();return [img.naturalWidth,img.naturalHeight];
  })()`),[1672,941]);
  assert.equal(start.level,'.48');assert(start.hit);assert.match(start.size,/cover/);
  await verifyDecorations();
  await overlayExclusions();
  await center('button[aria-label="复制代码"]');
  const unselected='aside a[href="#tones"]';
  const flat=await evaluate(`getComputedStyle(document.querySelector('${unselected}')).boxShadow`);
  wc.sendInputEvent({type:'mouseMove',...await center(unselected)});
  await expect(()=>evaluate(`document.querySelector('${unselected}').matches(':hover')`),'Sidebar hover');
  assert.notEqual(await evaluate(`getComputedStyle(document.querySelector('${unselected}')).boxShadow`),flat);
  const shadow=()=>evaluate('getComputedStyle(document.querySelector("footer > :first-child")).boxShadow');
  const inactive=await shadow();
  await evaluate("document.querySelector('textarea').focus()");
  await wc.insertText('能再加一颗天狼星吗？');
  assert.equal((await state()).input,'能再加一颗天狼星吗？');
  await capture('orbit-focus');
  assert.notEqual(await shadow(),inactive);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('footer > :first-child')).backgroundImage.includes('data:image/svg+xml')`),false);
  await evaluate(`document.querySelector('button[type="submit"]').addEventListener('click',e=>{e.currentTarget.dataset.sent='once'}, {once:true})`);
  const send=await center('button[type="submit"]');
  wc.sendInputEvent({type:'mouseMove',...send});
  for(const type of ['mouseDown','mouseUp'])wc.sendInputEvent({type,...send,button:'left',clickCount:1});
  await expect(()=>evaluate(`document.querySelector('button[type="submit"]').dataset.sent==='once'`),'Send click');
  wc.sendInputEvent({type:'mouseMove',x:0,y:0});
  await evaluate("document.querySelector('textarea').value='';document.activeElement.blur()");
  await verifyDecorations();
  const standard=await capture('standard');
  console.log('CHOOSE plain-standard');
  await expect(async()=>!(await orbit()).length,'Decoration switch did not clear all accents');
  const plain=await state();
  assert(plain.image);assert.equal(plain.level,'.48');assert.deepEqual(plain.rect,start.rect);
  await checkControls();
  const undecorated=await capture('plain-standard');
  assert(Math.max(...undecorated)-Math.min(...undecorated)>35,'Plain wallpaper covered');
  console.log('CHOOSE standard');
  await expect(async()=>(await orbit()).length===painted.length,'Decoration restore');
  await verifyDecorations();
  compareArt(await capture('orbit-restored'),standard,'decorations restored');
  console.log('Orbit controls, popups, focus, send click and wallpaper-only switch passed');
  await evaluate(`(() => {
    const log=document.querySelector("section");
    for(let i=0;i<12;i++)log.appendChild(log.querySelector("article:last-of-type").cloneNode(true));
    log.scrollTop=200;
    return true;
  })()`);
  assert.equal(await evaluate('document.querySelector("section").scrollTop'),200);
  await evaluate(`(() => {
    const log=document.querySelector("section");
    for(let i=0;i<12;i++)log.lastElementChild.remove();
    log.scrollTop=0;
    return true;
  })()`);
  const other=make();
  await other.loadURL('app://-/index.html?initialRoute=/pet');
  await wait(250);
  assert.equal(await other.webContents.executeJavaScript('getComputedStyle(document.querySelector("main")).backgroundImage'),'none');
  other.destroy();
  for(const [mode,level] of [['light','.77'],['bright','.28'],['off',''],['standard','.48']]){
    console.log('CHOOSE '+mode);
    await expect(async()=>(await state()).level===level,'Wrong mode: '+mode);
    const current=await state();
    assert.equal(current.image,mode!=='off');assert(current.hit);assert.deepEqual(current.rect,start.rect);
    assert.deepEqual(await orbit(),mode==='off'?[]:painted);
    await capture(mode);
    await evaluate("document.querySelector('textarea').focus()");
    await wc.insertText('消息草稿');
    assert.equal((await state()).input,'消息草稿');
    await evaluate("document.querySelector('textarea').value='';document.activeElement.blur()");
  }
  assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),true);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('footer > :first-child')).transitionDuration"),'0s');
  await evaluate("document.documentElement.classList.add('collapsed')");
  await checkControls();
  assert.equal(await evaluate("document.querySelector('aside').clientWidth"),0);
  await capture('orbit-collapsed');
  await evaluate("document.documentElement.classList.remove('collapsed')");
  win.setSize(475,830);
  await expect(async()=>(await state()).vw===475,'Narrow resize');
  await checkControls();
  await capture('orbit-narrow');
  win.setSize(1920,1080);
  await capture('desktop-chat');
  win.setSize(1440,900);
  await evaluate(`(() => {
    document.querySelector('main').classList.add('welcome');
    document.querySelector('section').innerHTML='<div data-testid="home-icon"></div><h1>今天想做点什么？</h1>';
    document.querySelector('[data-testid="home-icon"]').append(document.querySelector('.brand svg').cloneNode(true));
  })()`);
  await expect(async()=>(await state()).level==='.13','New thread');
  await capture('welcome');
  win.setSize(890,785);
  await capture('compact');
  win.setSize(2048,880);
  await capture('wide');
  win.setSize(1440,900);
  await win.loadURL('app://-/index.html?reload=1');
  await expect(async()=>(await state()).image,'Reload');
  await evaluate("document.documentElement.classList.add('light')");
  await verifyDecorations();
  const day=await capture('day');

  // Swap the view in-place, as happens on a client-side route change. Remove
  // every marker recognized by v4.2 so a legacy match cannot hide a failure.
  await evaluate(`(() => {
    const old=document.querySelector('main');
    const root=document.querySelector('#current-layout').content.firstElementChild.cloneNode(true);
    const thread=root.querySelector('.thread-scroll-container');
    const log=old.querySelector('section'),editor=old.querySelector('footer');
    log.removeAttribute('role');
    for(const entry of log.querySelectorAll('article')){
      entry.dataset.testid=entry.dataset.messageAuthorRole+'-message';
      entry.removeAttribute('data-message-author-role');
    }
    root.querySelector('.app-shell-main-content-frame').prepend(old.querySelector('header'));
    editor.firstElementChild.className='chat-input';
    thread.prepend(log);
    thread.after(editor);
    old.replaceWith(root);
    return true;
  })()`);
  assert.equal(await evaluate(`!!document.querySelector('main, [role="main"], .composer-surface-chrome, [data-message-author-role]')`),false);
  await expect(async()=>(await state()).image,'Current chat structure missed');
  const modern=await state();
  assert(modern.hit);assert.match(modern.size,/cover/);
  await verifyDecorations();
  await overlayExclusions();
  compareArt(await capture('current-day'),day,'light theme');
  await evaluate("document.documentElement.classList.remove('light')");
  await verifyDecorations();
  compareArt(await capture('current-night'),standard,'dark theme');
  const surfaces=()=>evaluate(`(() => {
    const css=sel=>getComputedStyle(document.querySelector(sel));
    const transparent=sel=>css(sel).backgroundImage==='none'&&css(sel).backgroundColor==='rgba(0, 0, 0, 0)';
    return {
      clear:['.app-shell-main-content-frame','.app-shell-main-content-top-fade','.w-full.h-full',
        '.thread-scroll-container','.from-token-main-surface-primary'].every(transparent),
      protected:['.closed-panel','aside','article','pre'].every(sel=>!transparent(sel))
    };
  })()`);
  assert.deepEqual(await surfaces(),{clear:true,protected:true});
  await evaluate("document.querySelector('textarea').focus()");
  await wc.insertText('重载前保留的消息');
  console.log('CHOOSE off');
  await expect(async()=>!(await state()).image,'Current layout remained styled');
  assert.equal((await surfaces()).clear,false);
  assert.deepEqual(await orbit(),[]);
  const cleared=await capture('current-off');
  assert(Math.max(...cleared)-Math.min(...cleared)<5,'Unexpected art after removal');
  console.log('CHOOSE standard');
  await expect(async()=>(await state()).image,'Current layout failed to restore');
  const restored=await state();
  assert.equal(restored.input,'重载前保留的消息');
  assert(restored.hit);assert.deepEqual(restored.rect,modern.rect);
  compareArt(await capture('current-restored'),standard,'restored theme');
  await evaluate(`document.querySelector('.thread-scroll-container').classList.remove('thread-scroll-container')`);
  // Identical outer shell, but without a chat. No art on other tools.
  assert.equal((await state()).image,false);
  assert.deepEqual(await orbit(),[]);
  await evaluate(`document.querySelector('.w-full.h-full').firstElementChild.classList.add('thread-scroll-container')`);
  assert((await state()).image);
  // A transitional shell can wrap a legacy main and still have multiple
  // opaque descendants. Paint the artwork only once, at the outer edge.
  const artLayers=await evaluate(`(() => {
    const wrap=(sel,tag,classes)=>{
      const node=document.querySelector(sel),parent=document.createElement(tag);
      parent.className=classes;node.replaceWith(parent);parent.appendChild(node);
    };
    wrap('.app-shell-main-content-frame','main','main-surface');
    wrap('section','div','bg-token-main-surface-primary h-full w-full');
    return Array.from(document.querySelectorAll('body *')).filter(
      node=>getComputedStyle(node).backgroundImage.includes('data:image/webp;base64,')).length;
  })()`);
  assert.equal(artLayers,1);
  compareArt(await capture('current-nested'),standard,'nested main');
  console.log('Old and current chat surfaces have matching wallpaper pixels');
  // Exercise the rich-text variant without relying on textarea, article
  // or data-testid attributes. The neutral host remains in charge of editing.
  await evaluate(`(() => {
    const editor=document.createElement('div'),draft=document.querySelector('textarea');
    editor.contentEditable='true';editor.className='ProseMirror';
    editor.innerHTML='<p class="is-editor-empty"><br></p>';
    draft.replaceWith(editor);
    const action=document.querySelector('button[type="submit"]');
    action.removeAttribute('type');action.removeAttribute('data-testid');
    action.setAttribute('aria-label','Send message');
    const article=document.querySelector('article:last-of-type'),message=document.createElement('div');
    message.className='_markdown_fixture';
    message.replaceChildren(...article.childNodes);article.replaceWith(message);
  })()`);
  assert.deepEqual(await evaluate(`['.chat-input','._markdown_fixture','[aria-label="Send message"]'].map(sel=>
    getComputedStyle(document.querySelector(sel)).backgroundImage.includes('linear-gradient'))`),[true,true,true]);
  const hasStars=()=>evaluate(`getComputedStyle(document.querySelector('.chat-input')).backgroundImage.includes('data:image/svg+xml')`);
  assert(await hasStars());
  await evaluate("document.querySelector('.ProseMirror').focus()");
  await wc.insertText('在星图中定位');
  assert.equal(await evaluate("document.querySelector('.ProseMirror').textContent"),'在星图中定位');
  assert.equal(await hasStars(),false);
  await evaluate("document.querySelector('.ProseMirror p').removeAttribute('class');document.activeElement.blur()");
  assert.equal(await hasStars(),false);
  await center('[aria-label="Send message"]');
  console.log('Rich editor, localized controls and Markdown fallback passed');
  const reopen=async query=>{
    win.destroy();
    await wait(120);
    win=make();wc=win.webContents;
    await win.loadURL('app://-/index.html?'+query);
  };
  console.log('CHOOSE off');
  await expect(()=>evaluate("getComputedStyle(document.querySelector('aside')).backgroundImage==='none'"),'Off before closing');
  await reopen('empty');
  await wait(350);
  assert.equal((await state()).image,false);
  assert.deepEqual(await orbit(),[]);
  console.log('CHOOSE bright');
  await expect(async()=>(await state()).level==='.28','Enabling a new chat after off');
  await verifyDecorations();
  await reopen('pending');
  assert.equal(await evaluate("!!document.querySelector('main')"),false);
  await wait(1250);
  await evaluate("const pending=document.querySelector('#pending-chat');pending.replaceWith(pending.content)");
  await expect(async()=>(await state()).level==='.28','Restoring a delayed chat without a settings change');
  await verifyDecorations();
  // Leave enough time for a full verification tick even if the shell was
  // mounted just after a failed check.
  await wait(2150);
  console.log('Resident session preserved off and restored star UI on a delayed new window');
  console.log('Fixture passed');
  app.quit();
}).catch(err=>{console.error(err);app.exit(1)});
