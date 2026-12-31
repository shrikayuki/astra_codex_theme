'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {serve}=require('../tools/serve.cjs');
const {nativeCodes,colors,packs}=require('../theme/exports.cjs');
const {prompts}=require('../theme/content.cjs');
const JSZip=require('jszip');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'test-results');
const assets=path.join(root,'dist/site');
const localTree=path.join(out,'offline');
fs.mkdirSync(out,{recursive:true});
async function extract(){
  const bundle=await JSZip.loadAsync(fs.readFileSync(path.join(assets,'Qunxing-Codex.zip')));
  for(const [name,f] of Object.entries(bundle.files)){
    const dest=path.resolve(localTree,name);
    assert(dest.startsWith(localTree+path.sep));
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,await f.async('nodebuffer'));
  }
}
const listen=sv=>new Promise(r=>sv.listen(0,'127.0.0.1',()=>r('http://127.0.0.1:'+sv.address().port+'/')));
async function run(){
  await extract();
  const main=serve(),local=serve(path.join(localTree,'Qunxing'));
  const [url,offline]=await Promise.all([listen(main),listen(local)]);
  const errors=[];
  let browser;
  try{
    const executablePath=process.env.CHROMIUM_PATH||(['/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f)));
    browser=await chromium.launch({executablePath,headless:true});
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true});
    await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(url).origin});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('request',r=>{const u=r.url();if(![url,offline].some(x=>u.startsWith(x))&&!u.startsWith('data:'))errors.push('Nonlocal request '+u)});
    page.on('response',r=>{if(r.status()>=400)errors.push('Bad status '+r.status()+' '+r.url())});
    // Inspect protocol URLs and prevent opening a real desktop client.
    await page.addInitScript(()=>{
      window.visitedCodex=[];
      document.addEventListener('click',evt=>{
        const a=evt.target.closest('a');
        if(a?.protocol==='codex:'){evt.preventDefault();window.visitedCodex.push(a.getAttribute('href'));}
      },true);
    });
    const click=async selector=>page.locator(selector).first().click();
    const visible=selector=>page.locator(selector).first().isVisible();
    const value=()=>page.locator('#draft').inputValue();
    const close=async()=>{await page.keyboard.press('Escape');await page.waitForSelector('dialog[open]',{state:'hidden'})};
    const open=async key=>{
      const nav='aside [data-open="'+key+'"]';
      if(await page.locator(nav).count() && !(await visible(nav)))await click('#showmenu');
      await click('[data-open="'+key+'"]');
      await page.waitForSelector('dialog[open][data-sheet="'+key+'"]');
    };
    const getTheme=()=>page.evaluate(()=>document.documentElement.dataset.theme);
    const desktop=async()=>page.setViewportSize({width:1440,height:900});
    const snap=async name=>{
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(im=>im.decode()))});
      await page.screenshot({path:path.join(out,name+'.png')});
    };
    const fit=async label=>{
      const result=await page.evaluate(()=>{
        const box=document.querySelector('#sheet[open] #panel')||document.querySelector('main');
        const above=box.scrollWidth>box.clientWidth+1||document.documentElement.scrollWidth>window.innerWidth;
        const badBtns=[...box.querySelectorAll('button,a, .tile b,.tile small')].filter(el=>{
          const rect=el.getBoundingClientRect();
          return rect.width>0&&(rect.right>window.innerWidth+2||rect.x<-1||(el.scrollWidth>el.clientWidth+2&&!el.matches('.path')));
        }).map(b=>[b.outerHTML.slice(0,105),b.clientWidth,b.scrollWidth]);
        return {above,badBtns};
      });
      assert(!result.above&&!result.badBtns.length, label+' '+JSON.stringify(result));
    };
    const goto=async target=>{await page.goto(target);await page.waitForSelector('#tones button',{state:'attached'});await page.evaluate(()=>document.fonts.ready)};
    const validLinks=async()=>{
      for(const f of await page.locator('dialog a[download]').evaluateAll(as=>as.map(a=>a.href))){
        assert(f.startsWith(url)||f.startsWith(offline),f);
        const head=await context.request.head(f);
        assert(head.ok()&&Number(head.headers()['content-length'])>50,f);
      }
    };
    const checkCompanionPack=async()=>{
      const card=page.locator('#panel .qx-roaming');
      assert.equal(await card.count(),1);
      const release='https://github.com/shrikayuki/astra_codex_theme/releases/download/v'+require('../package.json').version;
      const links=await page.locator('#panel a[href*="/releases/download/"]').evaluateAll(as=>as.map(a=>a.href));
      assert.deepEqual(links,['x64','arm64'].map(arch=>release+'/Qunxing-Windows-'+arch+'.zip'));
      assert.equal(await card.locator('a').count(),2);
      assert.match(await card.innerText(),/Qunxing\.exe.*鲜明.*开启自动陪伴/);
      assert.match(await card.innerText(),/前台.*随窗.*54/);
      assert.match(await card.innerText(),/登录预开并打开 Codex.*Codex · 群星/);
      await card.locator('summary').click();
      const help=await card.locator('details').innerText();
      for(const term of ['启动','托盘','仅本次','关闭自动陪伴','手动','私有调试管道','登录预开','只建桌面入口并打开','取消固定内嵌'])assert(help.includes(term),term);
      await card.locator('summary').click();
    };
    await goto(url);
    await snap('Qunxing');
    assert.equal(await page.getAttribute('#wall','src'),'media/moonrise.webp');
    await fit('desktop');
    assert.equal(await getTheme(),'nebula');
    assert.equal(await page.title(),'群星 · Codex 启动台');
    for(const t of colors) {
      await click('#tone');
      await click('#tones [data-theme-id="'+t.id+'"]');
      assert.equal(await getTheme(),t.id);
      if(t.id!=='nebula')await snap(t.id);
    }
    await page.reload();
    assert.equal(await getTheme(),'lunar');
    await click('#tone');await click('#tones [data-theme-id=nebula]');
    await open('palette');
    for (const os of ['Windows','macOS'])for (const t of colors){
      await click('[data-platform="'+os+'"]');
      await click('#panel [data-theme-id="'+t.id+'"]');
      await click('[data-action="copy-theme"]');
      const code=await page.evaluate(()=>navigator.clipboard.readText());
      assert.equal(code,nativeCodes[os][t.id]);
      await validLinks();
    }
    await click('#panel [data-theme-id=nebula]');await click('[data-platform=Windows]');
    await click('[data-color]');
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),colors[0].surface);
    await close();
    console.log('All theme switches, both OS modes, native clipboard content and color copying OK');
    const input=page.locator('#draft');
    await click('#launch');assert.equal(await page.evaluate(()=>window.visitedCodex.length),0);
    await click('.cards [data-prompt="0"]');
    assert.equal(await value(),prompts[0].text);
    await page.keyboard.press('Control+k');
    await page.fill('#search','补全测试');
    assert.equal(await page.locator('#results button').count(),1);
    await click('#results button');
    assert.equal(await value(),prompts[0].text+'\n\n'+prompts[3].text);
    await input.fill('测试 "边界" & : ++ %27 #? 🐉\n<script>fail()</script>');
    await click('.save');assert.equal(await page.textContent('#count'),'1');
    await click('.save');assert.equal(await page.textContent('#count'),'1');
    const saved=await value();
    await click('[data-open=home]');assert.equal(await value(),'');
    await open('saved');await click('[data-load="0"]');assert.equal(await value(),saved);
    await open('directory');
    await page.fill('#cwd','../wrong');await click('[data-action="use-path"]');assert(await visible('#path-msg.error'));
    const testPath='D:\\Work\\M42 & 星图';
    await page.fill('#cwd',testPath);await page.keyboard.press('Enter');
    await click('#launch');
    const links=await page.evaluate(()=>window.visitedCodex);
    assert.equal(links.length,1);
    const link=new URL(links[0]);
    assert.equal(link.protocol,'codex:');assert.equal(link.hostname,'threads');assert.equal(link.pathname,'/new');
    assert.equal(link.searchParams.get('prompt'),saved);assert.equal(link.searchParams.get('path'),testPath);
    assert.equal([...link.searchParams].length,2);
    await click('#panel [data-action=copy-draft]');
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),saved);
    await close();
    await page.reload();
    assert.equal(await page.textContent('#folder span'),'选择项目');
    await open('saved');await click('[data-delete]');await click('[data-confirm-delete]');
    assert(await visible('dialog .empty'));await close();
    await input.fill('文'.repeat(400));await input.press('Control+Enter');
    assert(await visible('[data-sheet=launch]'));
    assert.equal(await page.evaluate(()=>window.visitedCodex.length),0);
    await close();
    await click('[data-open=home]');await click('[data-action=stash]');
    assert.equal(await value(),'');assert.equal(await page.textContent('#count'),'1');
    console.log('Prompt insertion, safe drafts, directory handling and encoded local deep link OK');
    await open('download');await validLinks();
    await checkCompanionPack();
    const pending=page.waitForEvent('download');
    await click('[download][href="Qunxing-Codex.zip"]');
    const file=await pending;
    assert.equal(file.suggestedFilename(),'Qunxing-Codex.zip');
    assert(fs.readFileSync(await file.path()).equals(fs.readFileSync(path.join(assets,'Qunxing-Codex.zip'))));
    await click('[data-guide=skin]');
    for(const key of ['skin','native','pet','cli','home']){
      await click('.tabs [data-guide="'+key+'"]');await validLinks();
      if(key==='skin'||key==='pet')await checkCompanionPack();
    }
    await close();await open('gallery');await validLinks();await checkCompanionPack();await click('[data-image="3"]');await validLinks();
    await page.locator('#zoom').waitFor({state:'visible',timeout:15000});await click('#panel [data-open=gallery]');
    await click('[data-wall="1"]');assert((await page.getAttribute('#wall','src')).endsWith('orbit.webp'));
    await open('gallery');await click('[data-wall="2"]');assert((await page.getAttribute('#wall','src')).endsWith('captain.webp'));await snap('captain');
    await open('gallery');await click('[data-wall="0"]');
    await open('profile');await validLinks();await click('#panel [data-open=pet]');await validLinks();
    assert.equal(await page.locator('.room-link').getAttribute('href'),'qunxing.html#action-36');
    await click('[data-edition=native]');
    await snap('pet');
    assert.equal(await page.locator('.room-link').getAttribute('href'),'qunxing.html#action-36');
    for(const [index,p] of packs.entries()){
      await click('[data-pet-set="'+index+'"]');
      const background=await page.locator('#mascot').evaluate(e=>e.style.backgroundImage);
      assert(background.includes('pet/'+p.id+'/spritesheet.webp'));
      assert((await page.locator('.path-sample code').textContent()).includes(p.id));
      await validLinks();
      for(let n=0;n<9;n++){
        await click('[data-track="'+n+'"]');
        assert.equal(await page.locator('#mascot').evaluate(el=>el.style.backgroundPositionY),-208*n+'px');
      }
    }
    await click('[data-edition="painted"]');await validLinks();
    assert((await page.locator('#mascot').evaluate(el=>el.style.backgroundImage)).includes('pet/qunxing-art/spritesheet.webp'));
    assert.equal(await page.locator('.room-link').getAttribute('href'),'qunxing.html#art-0');
    for(let n=0;n<9;n++){
      await click('[data-track="'+n+'"]');
      assert.equal(await page.locator('#mascot').evaluate(el=>el.style.backgroundPositionY),-208*n+'px');
      assert.equal(await page.locator('.room-link').getAttribute('href'),'qunxing.html#art-'+n);
    }
    await snap('painted-pet');
    await click('[data-edition="native"]');
    await click('[data-pet-set="0"]');
    await click('[data-action=pause]');await close();
    await click('#collapse');await page.waitForSelector('#showmenu',{state:'visible'});
    await click('#showmenu');assert(await visible('aside'));
    console.log('Archive download, gallery, 54 gestures and 9 paintings, sidebar and guide targets OK');
    const viewports=[[320,568],[360,800],[375,667],[390,844],[428,926],[600,800],[680,740],[681,740],[768,1024],[880,890],[881,740],[960,690],[1024,768],[1160,780],[1280,800],[1366,768],[1440,900],[1536,864],[1680,1050],[1920,1080],[2560,1080]];
    for(const [width,height] of viewports){
      await page.setViewportSize({width,height});await fit(width+'x'+height);
      if([390,768,1366,1920,2560].includes(width))await snap('home-'+width);
    }
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:width===320?640:900});
      for(const label of ['palette','pet','download','gallery','profile','guide','saved','library','directory']){
        await open(label);
        await fit('panel '+width+' '+label);
        await validLinks();
        if(width===390&&['pet','download'].includes(label))await snap(label+'-'+width);
        await close();
      }
    }
    await desktop();await goto(offline);
    assert(await page.evaluate(()=>document.documentElement.hasAttribute('data-local-kit')));
    for(const key of ['download','pet','gallery','guide']){
      await open(key);await validLinks();
      if(key==='download'||key==='gallery')await checkCompanionPack();
      await close();
    }
    // Validate shared art in both pages extracted from the release archive.
    await goto(offline+'index.html');
    assert.deepEqual(await page.evaluate(()=>[sheetURLs.length,portraitURLs.length,typeof createQunxing]),[54,9,'function']);
    await page.goto(offline+'qunxing.html');
    await page.waitForFunction(()=>document.querySelector('#live image, #pat canvas'));
    assert.deepEqual(await page.evaluate(()=>[sheetURLs.length,portraitURLs.length]),[54,9]);
    assert(!errors.length,JSON.stringify(errors));
    console.log('21 viewport sizes, all 9 panels at 3 widths, extracted offline bundle, no client errors or remote requests');
  }finally{
    await browser?.close();
    main.closeAllConnections();local.closeAllConnections();main.close();local.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
