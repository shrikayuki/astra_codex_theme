'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const JSZip=require('jszip'),sharp=require('sharp');
const {chromium}=require('playwright');
const {serve}=require('../tools/serve.cjs');
const {packs,tracks}=require('../pet/catalog.cjs');
const {petArt}=require('../pet/painted.cjs');
const {pose,cell}=require('../pet/moves.cjs');
const {rig}=require('../pet/model.cjs');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist/site');
const out=path.join(root,'test-results/room');
fs.mkdirSync(out,{recursive:true});
const listen=sv=>new Promise(ok=>sv.listen(0,'127.0.0.1',()=>ok('http://127.0.0.1:'+sv.address().port+'/')));
function sequence(){
 const hashSet=new Set();
 for(let k=0;k<packs.length;k++)for(let r=0;r<9;r++){
  assert.equal(rig(pose(k,r,0)),rig(pose(k,r,1)));
  const count=tracks[r].length-1;
  assert.equal(new Set(Array.from({length:count},(_,i)=>cell(k,r,i).frame)).size,4,'missing native key drawing');
  for(const n of [4,5,6,8,24]){
   if(n!==24)assert.equal(new Set(Array.from({length:n},(_,i)=>pose(k,r,i/n,n).frame)).size,4,'missing remix key drawing');
   const samples=new Set();
   for(let i=0;i<n;i++){
    const src=rig(pose(k,r,i/n));
    assert(!/NaN|Infinity|undefined|<script/.test(src));
    samples.add(src);
    hashSet.add(require('node:crypto').createHash('sha256').update(src).digest('hex'));
   }
   assert.equal(samples.size,n,'frozen motion '+k+'/'+r+' '+n);
  }
 }
 assert(hashSet.size>=54*24);
 console.log('54 complete loops, distinct frames at every native frame count');
}
async function checkExport(file){
 const z=await JSZip.loadAsync(file,{checkCRC32:true});
 assert.deepEqual(Object.keys(z.files).sort(),['qunxing-mix/pet.json','qunxing-mix/spritesheet.webp']);
 const manifest=JSON.parse(await z.file('qunxing-mix/pet.json').async('string'));
 assert.equal(manifest.id,'qunxing-mix');
 assert.equal(manifest.spritesheetPath,'spritesheet.webp');
 assert.match(manifest.description,/贴贴小兔、接甜甜圈/);
 const sheet=await z.file('qunxing-mix/spritesheet.webp').async('nodebuffer');
 const {data,info}=await sharp(sheet).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 assert.deepEqual([info.width,info.height,info.channels],[1536,1872,4]);
 let frames=0,margin=200;
 for(let row=0;row<9;row++)for(let col=0;col<8;col++){
  let filled=0;
  for(let y=0;y<208;y++)for(let x=0;x<192;x++){
    const a=data[4*((row*208+y)*1536+col*192+x)+3];
    if(a>8){filled++;margin=Math.min(margin,x,y,191-x,207-y)}
  }
  if(col<tracks[row].length-1){assert(filled>8200,row+'/'+col+' empty');frames++}
  else assert.equal(filled,0);
 }
 assert.equal(frames,57);assert(margin>=5);
 console.log('Browser-exported remix: 57 visible frames, 15 blank,',margin,'px minimum margin');
}
// Drive the real offline player at exact action boundaries without spending
// minutes waiting for two full rounds. Keep this clock out of the UI tests.
async function checkShuffle(browser,url){
 const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
   const pending=new Map();
   let next=0,time=0,seed=71;
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   window.requestAnimationFrame=fn=>{pending.set(++next,fn);return next};
   window.cancelAnimationFrame=id=>pending.delete(id);
   function tick(dt){
     time+=dt;
     const callbacks=[...pending.values()];
     pending.clear();
     for(const cb of callbacks)cb(time);
   }
   window.elapse=ms=>{
     tick(0);
     while(ms>0){const dt=Math.min(ms,250);tick(dt);ms-=dt}
     return Number(document.documentElement.dataset.action);
   };
 });
 const lengths=[...packs,petArt].flatMap(p=>p.actions.map(a=>a[1]));
 const original=tracks.map(t=>t.slice(1).reduce((s,d)=>s+d,0));
 const advance=ms=>page.evaluate(dt=>window.elapse(dt),ms);
 const click=id=>page.evaluate(sel=>document.querySelector(sel).click(),id);
 async function rounds(offset,size,exact=false){
   const seen=await page.evaluate(({size,times,exact})=>{
     const seen=[];
     for(let pos=0;pos<2*size;pos++){
       const n=elapse(0),duration=times[exact?n%9:n];
       const counter=document.querySelector('#round').textContent;
       if(counter!==(pos%size+1)+' / '+size)throw Error('Wrong round indicator '+counter);
       if(elapse(duration-1)!==n)throw Error('Interrupted action '+n);
       if(elapse(1)===n)throw Error('Repeated action '+n);
       seen.push(n);
     }
     return seen;
   },{size,times:exact?original:lengths,exact});
   const expected=Array.from({length:size},(_,i)=>offset+i);
   for(const start of [0,size]){
     const order=seen.slice(start,start+size);
     assert.deepEqual(order.slice().sort((a,b)=>a-b),expected);
     assert(order.some((n,i)=>i>0&&n-offset!==(order[i-1]-offset+1)%size),'sequential playback');
   }
   assert.notEqual(seen[size-1],seen[size]);
   if(!offset)assert.equal(new Set(seen.slice(0,size).map(n=>Math.floor(n/9))).size,6);
 }
 try{
   await page.goto(url);
   assert.equal(await page.getAttribute('#auto','aria-checked'),'true');
   assert.equal(await page.getAttribute('#play','aria-label'),'暂停');
   assert.equal(await advance(0),36);
   await rounds(0,54);
   await click('[data-flavour="3"]');await click('[data-pose="7"]');
   assert.equal(await advance(500),34);
   await click('#play');
   assert.equal(await advance(15000),34);
   assert.equal(await page.getAttribute('#auto','aria-checked'),'true');
   await click('#play');
   assert.equal(await advance(lengths[34]-501),34);
   assert.notEqual(await advance(1),34);
   await click('#auto');
   const held=await advance(0);
   assert.equal(await advance(15000),held);
   assert.equal(await page.getAttribute('#play','aria-label'),'暂停');
   await click('#auto');await click('#painted');
   await rounds(54,9);
   await click('#native');await click('#animated');
   await rounds(0,54,true);
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.waitForFunction(()=>document.querySelector('#play').ariaLabel==='播放',null,{polling:50});
   const still=await advance(0);
   assert.equal(await advance(15000),still);
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.goto(url+'#pocket-16');await page.reload();
   assert(await page.isVisible('.mini .bar #auto'));
   assert.equal(await advance(lengths[16]-1),16);
   assert.notEqual(await advance(1),16);
   await click('#auto');
   const loop=await advance(0);
   assert.equal(await advance(15000),loop);
   await page.reload();
   assert.equal(await page.getAttribute('#auto','aria-checked'),'false');
   assert.deepEqual(errors,[]);
   console.log('Shuffle: all six packs × two rounds at both speeds, nine portraits, manual selection, pause, reduced motion and mini controls');
 }finally{await page.close()}
}
async function run(){
 sequence();
 const zip=await JSZip.loadAsync(fs.readFileSync(path.join(dist,'Qunxing-Moe.zip')),{checkCRC32:true});
 const pageName='qunxing.html';
 const dir=path.join(out,'offline');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,pageName),await zip.file('Qunxing/'+pageName).async('nodebuffer'));
 const main=serve(),standalone=serve(dir);
 const [url,local]=await Promise.all([listen(main),listen(standalone)]);
 const errors=[];
 let browser;
 try{
  const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>fs.existsSync(f));
  browser=await chromium.launch({executablePath,headless:true});
  await checkShuffle(browser,local+pageName);
  const context=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true});
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errors.push(m.type()+' '+m.text().slice(0,300))});
  page.on('request',r=>{
    if(![url,local,'blob:','about:','data:'].some(v=>r.url().startsWith(v)))errors.push('external: '+r.url());
  });
  page.on('response',r=>{if(r.status()>=400)errors.push('http '+r.status()+' '+r.url())});
  const goto=async base=>{await page.goto(base+pageName);await page.waitForSelector('.screen:not([hidden])');await page.evaluate(()=>document.fonts.ready)};
  const click=selector=>page.locator(selector).first().click();
  const act=()=>page.locator('#act').textContent();
  const snap=async name=>{await page.screenshot({path:path.join(out,name+'.png'),fullPage:true})};
  const fit=async(width,height)=>{
    await page.setViewportSize({width,height});
    const overflow=await page.evaluate(()=>{
      const bad=[];
      if(document.documentElement.scrollWidth>innerWidth)bad.push('page '+document.documentElement.scrollWidth);
      for(const el of document.querySelectorAll('header button,header a,.pose,.actions button,.player button,.auto,.album-title,.sets button,.name,.mix-row,dialog[open] .inner,.speech')){
        const b=el.getBoundingClientRect();
        if(!b.width)continue;
        if(b.left<-.6||b.right>innerWidth+.6||el.scrollWidth>el.clientWidth+2)bad.push(el.tagName+'.'+el.className+' '+el.textContent.trim()+' '+b.x+'/'+b.right);
      }
      return bad;
    });
    assert.equal(overflow.length,0,width+'×'+height+' '+overflow);
  };
  const download=async(selector,name)=>{
    const pending=page.waitForEvent('download',{timeout:45000});await click(selector);
    const item=await pending;
    if(name)assert.equal(item.suggestedFilename(),name);
    const bytes=fs.readFileSync(await item.path());
    return bytes;
  };
  await goto(url);
  assert.equal(await act(),'星尾轻摇');
  assert.equal(await page.getAttribute('#auto','aria-checked'),'true');
  await page.waitForSelector('canvas[data-figure^="move-36-"]');
  await click('#painted');assert.equal(await act(),'星瞳托腮');
  await page.waitForSelector('canvas[data-figure="art-0"]');
  await page.waitForFunction(()=>{const c=document.querySelector('#pat canvas');return c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]>40});
  await snap('Qunxing-portraits');
  await click('#animated');assert.equal(await act(),'星尾轻摇');
  assert.equal(await page.getAttribute('#play','aria-label'),'播放');
  await snap('Qunxing-day');
  const all=await download('#all','Qunxing-Moe.zip');
  assert(all.equals(fs.readFileSync(path.join(dist,'Qunxing-Moe.zip'))));
  await click('#light');await click('[data-flavour="2"]');await snap('Qunxing-night');
  await click('#light');await click('[data-flavour="0"]');
  const seen=await page.evaluate(async()=>{
    const titles=[];
    for(let i=0;i<6;i++){
      document.querySelector('[data-flavour="'+i+'"]').click();
      for(const b of document.querySelectorAll('[data-pose]')){
        b.click();
        const c=document.querySelector('#pat canvas');
        // Wait for the just-selected image. Rechecking the previous pixels
        // would let a missing WebP pass whenever decoding is asynchronous.
        const prefix='move-'+titles.length+'-';
        if(!c.dataset.figure?.startsWith(prefix)){
          await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('Missing '+prefix)),4000);
            c.addEventListener('qunxing:art-ready',()=>{clearTimeout(timer);resolve()},{once:true});
          });
        }
        if(!c.dataset.figure?.startsWith(prefix))throw Error('Stale cel '+prefix);
        const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        let fill=0;for(let j=3;j<data.length;j+=4)if(data[j]>8)fill++;
        if(fill<c.width*c.height*.27)throw Error('empty '+b.innerText);
        if(b.getAttribute('aria-pressed')!=='true'||c.hidden)throw Error('missing state');
        titles.push(document.querySelector('#act').textContent);
      }
    }
    return titles;
  });
  assert.deepEqual(seen,packs.flatMap(x=>x.actions.map(a=>a[0])));
  assert.equal(errors.length,0,errors.join('\n'));
  await page.keyboard.press('ArrowRight');assert.equal(await act(),'摸摸头');
  await page.keyboard.press('ArrowLeft');assert.equal(await act(),'眨眼飞吻');
  await click('#random');assert.notEqual(await act(),'眨眼飞吻');
  await click('[data-flavour="2"]');await click('[data-pose="6"]');
  const pet=page.locator('#pat'),before=await pet.boundingBox();
  const cx=before.x+before.width/2,cy=before.y+before.height/2;
  await page.mouse.move(cx,cy);await page.mouse.down();
  await page.mouse.move(cx+66,cy,{steps:5});await page.mouse.up();
  assert((await pet.boundingBox()).x>before.x+40);
  assert((await page.textContent('#speech')).includes('兔兔'),'drag triggered head pat');
  await page.mouse.down();await page.mouse.move(cx,cy,{steps:5});await page.mouse.up();
  await click('#pat');
  assert(!/兔兔/.test(await page.textContent('#speech')));
  await page.waitForFunction(()=>document.querySelector('#speech').textContent.includes('兔兔'));
  await click('#native');assert.equal(await page.getAttribute('#native','aria-pressed'),'true');
  await click('#play');
  await page.waitForTimeout(310);
  await click('#play');
  await click('#native');
  assert.equal(await page.getAttribute('#play','aria-label'),'播放');
  console.log('All 54 thumbnails and poses, head pat and return, native timing, pause and keyboard controls');
  await click('[data-flavour="0"]');
  const image=await download('#photo','群星-摸摸头.png');
  const meta=await sharp(image).metadata();
  assert.deepEqual([meta.width,meta.height,meta.hasAlpha],[1152,1248,true]);
  const stat=await sharp(image).stats();
  assert(stat.channels[3].max===255&&stat.channels[3].min===0);
  fs.writeFileSync(path.join(out,'Headpat-shot.png'),image);
  const widths=[[1280,720],[1366,768],[1024,768],[901,704],[768,1024],[575,730],[428,926],[390,844],[360,800],[320,568]];
  for(const [w,h] of widths){
    await fit(w,h);
    if(w===390){await page.locator('.toast').waitFor({state:'hidden'});await page.waitForTimeout(210);await snap('Qunxing-mobile')}
  }
  await click('#help');await fit(320,568);await page.keyboard.press('Escape');
  await click('#mix');await fit(320,568);await page.keyboard.press('Escape');
  await fit(1440,900);
  await goto(local);
  assert.equal(await page.getAttribute('#all','href'),null);
  assert(await page.isHidden('#download-all'));await click('#mix');
  await page.locator('[data-slot="0"]').selectOption('24');
  await click('[data-peek="0"]');
  assert.equal(await act(),'贴贴小兔');
  await click('#mix');await click('#reset');assert.equal(await page.inputValue('[data-slot="0"]'),'36');
  for(const [i,id] of [24,13,56,57,58,59,60,61,62].entries()){
    await page.locator('[data-slot="'+i+'"]').selectOption(String(id));
  }
  await snap('Qunxing-mixer');
  const custom=await download('#export','Qunxing-Mix.zip');
  fs.writeFileSync(path.join(out,'Qunxing-Mix.zip'),custom);
  await checkExport(custom);
  await page.keyboard.press('Escape');
  await page.reload();await click('#mix');
  assert.equal(await page.inputValue('[data-slot="0"]'),'24');
  await page.keyboard.press('Escape');
  await click('#animated');
  assert.equal(await page.getAttribute('#play','aria-label'),'播放');
  await click('#auto');
  assert.equal(await page.getAttribute('#auto','aria-checked'),'false');
  await click('#auto');
  assert.equal(await page.getAttribute('#auto','aria-checked'),'true');
  await click('#play');
  await page.waitForFunction(()=>document.querySelector('#act').textContent!=='星尾轻摇',null,{timeout:14000});
  await click('#play');
  await page.goto(local+pageName+'#art-3');await page.reload();await page.waitForSelector('.screen:not([hidden])');
  assert.equal(await act(),'挥手亮卡');
  const paintedPhoto=await download('#photo','群星-挥手亮卡.png');
  const imageStats=await sharp(paintedPhoto).stats();
  assert.equal(imageStats.channels[3].max,255);assert.equal(imageStats.channels[3].min,0);
  await page.goto(local+pageName+'#action-36');await page.reload();await page.waitForSelector('.screen:not([hidden])');
  assert.equal(await act(),'星尾轻摇');
  await page.goto(local+pageName+'#pocket-16');
  await page.reload();await page.waitForSelector('body.mini');
  await fit(306,368);
  assert(await page.isVisible('.mini .bar #auto'));
  assert.equal(await act(),'搅拌奶油');
  await click('#next');assert.equal(await act(),'咔嚓饼干');
  await page.waitForTimeout(225);await snap('Qunxing-mini');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Photo, responsive UI, extracted standalone page, remix, auto-advance, mini window, no external requests');
 }finally{
  if(errors.length)console.error(errors);
  await browser?.close();for(const s of [main,standalone]){s.closeAllConnections();s.close()}
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
