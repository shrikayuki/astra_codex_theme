'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const JSZip=require('jszip');
const sharp=require('sharp');
const {chromium}=require('playwright');
const {output}=require('../tools/pet-links.cjs');
const {tracks,packs,suggested}=require('../pet/catalog.cjs');
const {petArt}=require('../pet/painted.cjs');
const {nativeCodes}=require('../theme/exports.cjs');
const root=path.resolve(__dirname,'..');
const dist=path.join(root,'dist');
const site=path.join(dist,'site');
const screenshots=path.join(root,'test-results','pet-links');
const release='https://github.com/shrikayuki/astra_codex_theme/releases/download/v'+require('../package.json').version+'/';
const nativeRelease='https://github.com/shrikayuki/astra_codex_theme/releases/download/v4.2.0/';
const ids=['star','hug','sweet','momo','dream','orbit','art','mix'].map(key=>'qunxing-'+key);
const labels=packs.flatMap(p=>p.actions);
const mix={id:'qunxing-mix',actions:suggested.map(i=>labels[i])};
const zipName=id=>id===mix.id?'Qunxing-Mix.zip':id+'.zip';

async function checkFiles(){
  const raw=fs.readFileSync(output,'utf8');
  assert(!raw.includes('__CARDS__'));
  assert(Buffer.byteLength(raw)<5*1024*1024,'Keep the offline preview light');
  assert.deepEqual(fs.readdirSync(path.join(dist,'pets')).filter(f=>f.endsWith('.webp')).sort(),ids.map(id=>id+'.webp').sort());
  const pets=[];
  for(const id of ids){
    const zip=await JSZip.loadAsync(fs.readFileSync(path.join(site,zipName(id))),{checkCRC32:true});
    const manifest=JSON.parse(await zip.file(id+'/pet.json').async('text'));
    assert.equal(manifest.id,id);
    assert.equal(manifest.spritesheetPath,'spritesheet.webp');
    const bytes=fs.readFileSync(path.join(dist,'pets',id+'.webp'));
    assert(bytes.equals(await zip.file(id+'/spritesheet.webp').async('nodebuffer')),id+' differs from manual download');
    if(id!==mix.id)assert(bytes.equals(fs.readFileSync(path.join(site,'pet',id,'spritesheet.webp'))));
    const meta=await sharp(bytes).metadata();
    assert.deepEqual([meta.width,meta.height,meta.format,meta.hasAlpha],[192*8,208*9,'webp',true]);
    const pack=[...packs,petArt,mix].find(p=>p.id===id);
    pets.push({id,bytes,name:manifest.displayName,actions:pack.actions});
  }
  return pets;
}

async function checkStrip(strip,pet){
  const {row,src,width,height,times,label}=strip;
  assert(row>=0&&row<9);
  assert.equal(pet.actions[row][0],label);
  assert.deepEqual(times,tracks[row].slice(1));
  assert.deepEqual([width,height],[192*times.length,208]);
  assert.match(src,/^data:image\/webp;base64,/);
  const data=Buffer.from(src.split(',')[1],'base64');
  // Compare the decoded transparent silhouette with the same region in the
  // original. Allow minor variations between WebP encoder releases.
  const alpha=await sharp(data).extractChannel('alpha').raw().toBuffer();
  const original=await sharp(pet.bytes).extract({top:208*row,left:0,width,height}).extractChannel('alpha').raw().toBuffer();
  assert.equal(alpha.length,original.length);
  let sum=0;
  for(let i=0;i<alpha.length;i++)sum+=Math.abs(alpha[i]-original[i]);
  assert(sum/alpha.length<1,pet.id+' row '+row+' differs from source');
  for(let x=0;x<times.length;x++){
    let visible=0;
    for(let y=0;y<208;y++)for(let dx=0;dx<192;dx++)if(alpha[width*y+x*192+dx]>127)visible++;
    assert(visible>1000,'Empty preview frame for '+pet.id);
  }
}

async function main(){
  fs.mkdirSync(screenshots,{recursive:true});
  const pets=await checkFiles();
  const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(fs.existsSync);
  const browser=await chromium.launch({headless:true,executablePath});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1050},locale:'zh-CN',reducedMotion:'reduce'});
    const errors=[];
    page.setDefaultTimeout(15000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    // Fulfil the page locally, block all other requests and intercept every
    // link and clipboard click. Never invoke Codex or modify user settings.
    const url='http://127.0.0.1:44213/Qunxing-Pets.html';
    await page.route('**/*',route=>{
      const target=route.request().url();
      if(target===url)return route.fulfill({path:output,contentType:'text/html; charset=utf-8'});
      errors.push('Unexpected request: '+target);
      return route.abort();
    });
    await page.addInitScript(()=>{
      window.opened=[];
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
        if(window.deny)throw Error('simulated clipboard refusal');
        window.copied=text;
      }}});
      document.addEventListener('click',event=>{
        const link=event.target.closest('a');
        if(link){event.preventDefault();window.opened.push(link.getAttribute('href'))}
      },true);
    });
    await page.goto(url);
    await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    assert.equal(await page.locator('article').count(),8);
    assert.equal(await page.locator('a').count(),19);
    assert.deepEqual(await page.locator('.portable a').evaluateAll(as=>as.map(a=>a.href)),
      ['x64','arm64'].map(arch=>release+'Qunxing-Windows-'+arch+'.zip'));
    assert.equal(await page.locator('.playback').innerText(),'播放动画');
    assert.deepEqual(await page.evaluate(()=>[window.opened,window.copied||'']),[[],'']);
    assert.deepEqual(errors,[]);
    for(const width of [1440,1024,871,768,620,390,360,320]){
      await page.setViewportSize({width,height:width===1440?1050:850});
      const bad=await page.evaluate(()=>{
        const nodes=[document.body,...document.querySelectorAll('article,.caption,.buttons,a')];
        return nodes.filter(node=>node.scrollWidth>node.clientWidth+1).map(n=>n.className||n.tagName);
      });
      assert.deepEqual(bad,[],'Overflow at width '+width+': '+bad);
      if(width===1440||width===390)await page.screenshot({path:path.join(screenshots,width===1440?'desktop.png':'mobile.png'),fullPage:true});
    }
    await page.setViewportSize({width:1440,height:1050});
    // Test the system preference, run an actual loop, then freeze it.
    await page.emulateMedia({reducedMotion:'no-preference'});
    const first=page.locator('article').first().locator('.film img:not([hidden])');
    await page.waitForFunction(()=>document.querySelector('.film img').style.left!=='0%');
    await page.locator('.playback').click();
    const frame=await first.evaluate(el=>el.style.left);
    await page.waitForTimeout(400);
    assert.equal(await first.evaluate(el=>el.style.left),frame);
    const activate=async anchor=>{
      await anchor.click();
      return page.evaluate(()=>window.opened.pop());
    };
    for(const [i,pet] of pets.entries()){
      const card=page.locator('article').nth(i);
      assert.equal(await card.getAttribute('id'),pet.id);
      const strips=await card.locator('.film img').evaluateAll(items=>items.map(img=>({
        row:Number(img.dataset.row),label:img.dataset.label,src:img.src,width:img.naturalWidth,height:img.naturalHeight,times:img.dataset.times.split(',').map(Number)
      })));
      assert.equal(strips.length,2);
      assert.notEqual(strips[0].row,strips[1].row);
      for(const strip of strips){
        await checkStrip(strip,pet);
        assert.equal(await card.locator('.move span').innerText(),strip.label);
        assert.equal(await card.locator('.film img:not([hidden])').getAttribute('data-row'),String(strip.row));
        await card.locator('.preview').click();
      }
      const deep=new URL(await activate(card.locator('.install')));
      assert.equal(deep.protocol,'codex:');
      assert.equal(deep.host,'pets');
      assert.equal(deep.pathname,'/install');
      assert.equal(deep.hash,'');
      assert.deepEqual([...deep.searchParams],[['name',pet.name],['imageUrl',nativeRelease+pet.id+'.webp']]);
      assert.equal(await activate(card.locator('.download')),nativeRelease+zipName(pet.id));
    }
    assert.equal(await activate(page.locator('.theme a')),'codex://settings');
    await page.locator('#copy-theme').click();
    assert.equal(await page.evaluate(()=>window.copied),nativeCodes.Windows.nebula);
    assert.match(await page.locator('[role=status]').innerText(),/Ctrl\+V/);
    await page.evaluate(()=>{window.deny=true});
    await page.locator('#copy-theme').click();
    assert.match(await page.locator('[role=status]').innerText(),/Ctrl\+C/);
    assert(await page.locator('textarea').isVisible());
    assert.equal(await page.locator('textarea').evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),nativeCodes.Windows.nebula);
    await page.locator('summary').click();
    assert(await page.locator('details p').first().isVisible());
    await page.setViewportSize({width:320,height:800});
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
    assert.deepEqual(await page.evaluate(()=>window.opened),[]);
    assert.deepEqual(errors,[]);
    console.log('Verified 8 original WebPs, 16 moving previews, 8 Codex links, 8 ZIP fallbacks, Windows theme, reduced motion and 8 viewport sizes.');
    console.log('Screenshots:',screenshots);
  }finally{
    await browser.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1});
