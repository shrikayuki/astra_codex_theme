'use strict';
// Run after npm run build. No CDN, system video encoder or real Codex session.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const sharp=require('sharp');
const {serve}=require('../tools/serve.cjs');
const assets=path.resolve(process.env.QUNXING_TEST_ROOT||path.join(__dirname,'../dist/site'));

async function run(){
  const server=serve(assets);
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  const base='http://127.0.0.1:'+server.address().port+'/';
  const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f));
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath});
    const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN',reducedMotion:'no-preference'});
    const errors=[];
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    page.on('request',r=>{
      if(![base,'blob:','data:'].some(prefix=>r.url().startsWith(prefix)))errors.push('Unexpected request '+r.url());
    });
    page.on('response',r=>{if(r.status()>=400)errors.push('Failed '+r.url())});
    const click=s=>page.locator(s).first().click();
    const close=async()=>{
      await page.keyboard.press('Escape');
      await page.waitForSelector('#sheet[open]',{state:'hidden'});
    };
    const open=async name=>{
      if(name==='timer')await click('#focus-tool');
      else{
        const nav='aside [data-open="'+name+'"]';
        if(page.viewportSize().width<=880)await click('#showmenu');
        await click(nav);
      }
      await page.waitForSelector('#sheet[open][data-sheet="'+name+'"]');
    };
    const fit=async label=>{
      const overflows=await page.evaluate(()=>{
        const panel=document.querySelector('#sheet[open] #panel')||document.querySelector('main');
        return [panel,...panel.querySelectorAll('button:not(.path),a,input[type=range],.qx-file-current,.composer-tools')].filter(el=>{
          const b=el.getBoundingClientRect();
          return b.width>0&&(el.scrollWidth>el.clientWidth+2||b.left<-2||b.right>innerWidth+2);
        }).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth]);
      });
      assert.deepEqual(overflows,[],label+' '+JSON.stringify(overflows));
    };
    const property=k=>page.evaluate(k=>document.documentElement.style.getPropertyValue('--qx-'+k),k);
    const setRange=(name,v)=>page.locator('#qx-'+name).evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));
    },v);
    const chosen=key=>'.qx-card[data-theme-id="'+key+'"]';
    const waitMotion=level=>page.waitForSelector('html[data-motion='+level+']');
    await page.goto(base);
    assert(await page.locator('#local-scene').isHidden());
    assert(await page.locator('#wall').isVisible());
    await open('pet');
    assert.equal(await page.getAttribute('[data-edition=native]','aria-pressed'),'true');
    await click('[data-edition=native]');
    assert.equal(await page.locator('[data-pet-set]').count(),6);
    assert.equal(await page.locator('[data-pet-set]').first().textContent(),'星航');
    assert.equal(await page.locator('[data-pet-set][aria-pressed=true]').textContent(),'星航');
    assert.equal(await page.locator('[data-pet-set] img').count(),6);
    assert.equal(await page.getAttribute('.room-link','href'),'qunxing.html#action-36');
    await click('[data-edition=painted]');
    assert.equal(await page.locator('[data-pet-set]').count(),0);
    assert.equal(await page.locator('[data-track]').count(),9);
    assert.equal(await page.locator('[href="qunxing-art.zip"]').count(),1);
    assert((await page.textContent('.path-sample code')).endsWith('qunxing-art'));
    for(let idx=0;idx<9;idx++){
      await click('[data-track="'+idx+'"]');
      assert.equal(await page.getAttribute('.room-link','href'),'qunxing.html#art-'+idx);
      assert.equal(await page.locator('#mascot').evaluate(el=>el.style.backgroundPositionY),-208*idx+'px');
    }
    await click('[data-edition=native]');
    await close();
    await click('.actions [data-open=download]');
    assert.equal(await page.locator('.qx-featured a[href="qunxing-star.zip"]').count(),1);
    assert.equal(await page.locator('.qx-featured a[href="qunxing-art.zip"]').count(),1);
    await click('.qx-pack-preview[data-action=art-preview]');
    assert.equal(await page.getAttribute('[data-edition=painted]','aria-pressed'),'true');
    await click('[data-edition=native]');await close();
    await page.fill('#draft','星🐉');
    assert.equal(await page.textContent('#char-count'),'2 字');
    await click('#tone');await click('#tones [data-open=studio]');
    assert.equal(await page.locator('.qx-card').count(),4);
    for(const id of ['rose','aurora','lunar','nebula']){
      await click(chosen(id));
      assert.equal(await page.getAttribute('html','data-theme'),id);
      assert.equal(await page.getAttribute(chosen(id),'aria-pressed'),'true');
    }
    await setRange('light',86);await setRange('glass',57);await setRange('frost',11);
    assert.equal(await property('light'),'86%');assert.equal(await property('glass'),'57%');assert.equal(await property('frost'),'11px');
    await click(chosen('lunar'));assert.notEqual(await property('glass'),'57%');
    await click(chosen('nebula'));assert.equal(await property('glass'),'57%');
    await click('[data-motion-mode=balanced]');await waitMotion('balanced');
    assert(await page.locator('.shooting-stars').isHidden());
    await page.reload();assert.equal(await property('frost'),'11px');await waitMotion('balanced');
    await open('studio');await click('#reset-glass');assert.equal(await property('light'),'100%');
    await click('[data-motion-mode=full]');
    await page.emulateMedia({reducedMotion:'reduce'});await waitMotion('still');
    assert(await page.locator('[data-motion-mode=full]').isDisabled());
    await page.emulateMedia({reducedMotion:'no-preference'});await waitMotion('full');
    await click('#panel [data-open=gallery]');
    const upload=file=>page.setInputFiles('#local-wall',file);
    const name='群星&<svg onload=alert(1)>.png';
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('#choose-local')]);
    await chooser.setFiles({name,mimeType:'image/png',buffer:Buffer.from('<svg></svg>')});
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('JPG'));
    assert.equal(await page.locator('#clear-local').count(),0);
    const image=await sharp({create:{width:64,height:36,channels:3,background:'#813ee2'}}).png().toBuffer();
    await upload({name,mimeType:'image/png',buffer:image});
    const waitImage=()=>page.waitForSelector('#scene[data-pic=local] #local-scene img');
    await waitImage();assert(await page.locator('#wall').isHidden());
    await page.reload();await waitImage();await open('gallery');
    assert.equal(await page.textContent('.qx-file-current b'),name);
    assert.equal(await page.locator('.qx-file-current b svg').count(),0);
    await click('[data-wall="1"]');await page.reload();
    await page.waitForSelector('#scene[data-pic=orbit]');await open('gallery');await click('#use-local');
    await waitImage();
    // Produce WebM in memory with Chromium itself. No binary test fixture required.
    await open('gallery');
    await page.evaluate(async()=>{
      const canvas=document.createElement('canvas');
      canvas.width=96;canvas.height=54;
      const brush=canvas.getContext('2d'),stream=canvas.captureStream(20);
      const chunks=[],rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
      rec.ondataavailable=event=>chunks.push(event.data);
      const done=new Promise(resolve=>rec.onstop=resolve);
      rec.start();
      for(let i=0;i<7;i++){
        brush.fillStyle='hsl('+i*15+' 90% 60%)';brush.fillRect(0,0,96,54);
        await new Promise(resolve=>setTimeout(resolve,60));
      }
      rec.stop();await done;stream.getTracks().forEach(track=>track.stop());
      const data=new DataTransfer(),input=document.querySelector('#local-wall');
      data.items.add(new File(chunks,'星空.webm',{type:'video/webm'}));
      input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    });
    const playing=()=>page.waitForFunction(()=>{
      const v=document.querySelector('#local-scene video');
      return v&&v.loop&&v.muted&&!v.paused&&v.src.startsWith('blob:');
    });
    await playing();await page.reload();await playing();
    await open('studio');await page.waitForSelector('#qx-plate canvas');
    await click('[data-motion-mode=still]');
    assert(await page.locator('#local-scene video').evaluate(v=>v.paused));
    await click('[data-motion-mode=full]');await playing();
    await click('#panel [data-open=gallery]');
    await click('#clear-local');
    await page.waitForSelector('#scene[data-pic=orbit] #wall');
    await page.waitForSelector('[data-wall="1"][aria-pressed=true]');
    await page.reload();await open('gallery');
    const deleted=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('qunxing-launcher');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,query=db.transaction('backgrounds').objectStore('backgrounds').count();
        query.onsuccess=()=>resolve(query.result===0);query.onerror=()=>reject(query.error);
        db.close();
      };
    }));
    assert(deleted);assert(await page.locator('#local-scene').isHidden());
    // A file may become unreadable after a browser upgrade. Users can still clear it.
    await page.evaluate(()=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('qunxing-launcher');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('backgrounds','readwrite');
        tx.objectStore('backgrounds').put(new Blob(['invalid'],{type:'image/png'}),'current');
        tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);db.close();
      };
    }));
    await page.reload();await open('gallery');await click('#clear-local');
    await page.waitForSelector('#clear-local',{state:'detached'});
    const cards=await page.locator('.gallery .photo').evaluateAll(nodes=>nodes.map(card=>({
      id:card.dataset.art,
      src:card.querySelector('a[download]').getAttribute('href'),
      size:card.querySelector('.photo-meta small').textContent,
      pack:card.querySelector('[data-outfit]')?.dataset.outfit
    })));
    assert.deepEqual(cards.map(c=>c.id),['moonrise','starlight','orbit','captain','hug','momo','sweet','dream','cruise','astral']);
    for(const [index,card] of cards.entries()){
      assert.equal(card.src,'wallpapers/'+card.id+'.png');
      const {width,height,hasAlpha}=await sharp(path.join(assets,card.src)).metadata();
      assert.equal(card.size.replaceAll(' ',''),width+'×'+height);
      if(index>2){
        assert.equal(hasAlpha,true,card.id);
        if(card.id==='astral')assert.equal(card.pack,undefined);
        else assert.equal(Number(card.pack),[4,5,0,1,2,3][index-3]);
      }
    }
    await click('[data-art=hug] [data-image]');
    assert.equal(await page.getAttribute('#zoom','src'),'wallpapers/hug.png');
    await click('#panel [data-open=gallery]');
    await click('[data-art=hug] [data-outfit]');
    assert.equal(await page.textContent('[data-pet-set][aria-pressed=true]'),'贴贴');
    await close();
    await open('gallery');await click('[data-art=captain] [data-wall]');
    await page.reload();await page.waitForSelector('#scene[data-pic=captain][data-portrait]');
    assert.equal(await page.locator('#wall').evaluate(el=>getComputedStyle(el).objectFit),'contain');
    await open('gallery');await click('[data-art=starlight] [data-wall]');
    assert.equal(await page.locator('#scene[data-portrait]').count(),0);
    console.log('Launcher materials, motion preferences, local image/video persistence and removal OK');

    await page.evaluate(()=>{
      window.phases=[];
      addEventListener('qunxing:focus',e=>window.phases.push(e.detail.phase));
    });
    await open('timer');await click('[data-minutes="5"]');
    assert.equal(await page.textContent('#timer-face output'),'05:00');
    await click('#timer-toggle');await open('timer');await click('#timer-toggle');
    assert.equal(await page.getAttribute('#focus-tool','data-clock'),'paused');
    await click('#timer-toggle');
    // Exercise the background/suspended-window path without waiting five minutes.
    await page.evaluate(()=>{
      const real=Date.now;
      try{Date.now=()=>real()+301000;document.dispatchEvent(new Event('visibilitychange'))}finally{Date.now=real}
    });
    assert.equal(await page.getAttribute('#focus-tool','data-clock'),'complete');
    assert.deepEqual(await page.evaluate(()=>window.phases),['reset','start','pause','resume','complete']);
    await open('timer');await click('#timer-reset');await click('#timer-toggle');
    await page.reload();
    assert.equal(await page.getAttribute('#focus-tool','data-clock'),'running');
    await page.fill('#draft','宽度测试');
    await page.emulateMedia({reducedMotion:'reduce'});
    for(const width of [320,390,600,680,768,881,1280,1440]){
      await page.setViewportSize({width,height:width<500?680:850});
      await fit('home '+width);
      const clearance=await page.evaluate(()=>{
        const img=document.querySelector('#wall').getBoundingClientRect();
        return document.querySelector('#perch').getBoundingClientRect().top-(img.top+img.height*.70);
      });
      assert(clearance>0,'Hero card covered at '+width);
      for(const key of ['studio','timer','gallery','pet','palette']){
        await open(key);await fit(key+' '+width);
        if(key==='pet'&&[320,390,1440].includes(width)){
          await click('[data-edition=painted]');await fit('painted '+width);
          await click('[data-edition=native]');
        }
        await close();
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Focus timer events, reload and launcher controls at eight widths OK');
  }finally{
    await browser?.close();
    server.closeAllConnections();server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
