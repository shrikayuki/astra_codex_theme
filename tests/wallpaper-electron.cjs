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
app.enableSandbox();
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true}}]);
const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
app.whenReady().then(async()=>{
  const ses=session.fromPartition('fixture',{cache:false});
  ses.webRequest.onBeforeRequest(({url},reply)=>reply({cancel:!url.startsWith('app://-/')&&!url.startsWith('data:')}));
  ses.protocol.handle('app',req=>req.url==='app://-/fixture.css'
    ? new Response(baseStyle,{headers:{'Content-Type':'text/css'}})
    : new Response(documentHTML,{headers:{'Content-Type':'text/html; charset=UTF-8',
    'Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src data:; script-src 'none'; connect-src 'none'"}}));
  const make=()=>new BrowserWindow({width:1440,height:900,show:true,enableLargerThanScreen:true,frame:false,
    webPreferences:{session:ses,backgroundThrottling:false,sandbox:true,nodeIntegration:false,contextIsolation:true}});
  const win=make(),wc=win.webContents;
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
    const pixels=screen.crop({x:Math.floor(width*.84),y:Math.floor(height*.11),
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
  await evaluate("document.querySelector('textarea').focus()");
  await wc.insertText('群星输入测试');
  assert.equal((await state()).input,'群星输入测试');
  await evaluate("document.querySelector('textarea').value='';document.activeElement.blur()");
  const standard=await capture('standard');
  await evaluate(`(() => {
    const log=document.querySelector("section");
    for(let i=0;i<12;i++)log.appendChild(log.lastElementChild.cloneNode(true));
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
    await capture(mode);
    await evaluate("document.querySelector('textarea').focus()");
    await wc.insertText('消息草稿');
    assert.equal((await state()).input,'消息草稿');
    await evaluate("document.querySelector('textarea').value='';document.activeElement.blur()");
  }
  win.setSize(1920,1080);
  await capture('desktop-chat');
  win.setSize(1440,900);
  await evaluate("document.querySelector('main').classList.add('welcome');document.querySelector('section').innerHTML='<div data-testid=home-icon></div><h1>今天想做点什么？</h1>'");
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
  const day=await capture('day');

  // Swap the view in-place, as happens on a client-side route change. Remove
  // every marker recognized by v4.2 so a legacy match cannot hide a failure.
  await evaluate(`(() => {
    const old=document.querySelector('main');
    const root=document.querySelector('#current-layout').content.firstElementChild.cloneNode(true);
    const thread=root.querySelector('.thread-scroll-container');
    const log=old.querySelector('section'),editor=old.querySelector('footer');
    log.removeAttribute('role');
    for(const entry of log.querySelectorAll('article'))entry.removeAttribute('data-message-author-role');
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
  compareArt(await capture('current-day'),day,'light theme');
  await evaluate("document.documentElement.classList.remove('light')");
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
  console.log('Fixture passed');
  app.quit();
}).catch(err=>{console.error(err);app.exit(1)});
