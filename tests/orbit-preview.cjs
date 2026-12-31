'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const pageFile=path.join(root,'dist/Qunxing-Star-Preview.html');
const out=path.join(root,'test-results/orbit-preview');
const keys=['welcome','pat','bubble','flutter','land','purr','stardust','choose'];
const read=name=>fs.readFileSync(path.join(root,name));
const text=fs.readFileSync(pageFile,'utf8');
async function run(){
  assert(Buffer.byteLength(text)<4*1024*1024);
  const scripts=[...text.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  assert(text.includes("script-src 'sha256-"+createHash('sha256').update(scripts[0][1].replace(/\r\n?/g,'\n')).digest('base64')+"'"));
  assert.equal((text.match(/data:image\/webp;base64,/g)||[]).length,9);
  assert.equal((text.match(/data:audio\/wav;base64,/g)||[]).length,8);
  for(const key of keys)assert(text.includes(read('sounds/'+key+'.wav').toString('base64')),key);
  assert(text.includes(read('wallpaper/moonrise.css').toString().split('/* QX_ORBIT */')[1]));
  fs.mkdirSync(out,{recursive:true});
  const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>fs.existsSync(p));
  const browser=await chromium.launch({executablePath,headless:true});
  const errors=[];
  try{
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1366,height:768},reducedMotion:'reduce',offline:true});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
    page.on('request',r=>{if(!r.url().startsWith('data:'))errors.push(r.url().slice(0,100))});
    // Load the unchanged standalone document in an isolated context; a
    // local web server and file URL permissions are both unnecessary.
    await page.setContent(text);
    await page.waitForSelector('canvas[data-frame="0"]');
    await page.evaluate(()=>document.fonts.ready);
    const shot=async name=>page.screenshot({path:path.join(out,name+'.png')});
    const fit=async(width,height)=>{
      await page.setViewportSize({width,height});
      const issues=await page.evaluate(()=>{
        const bad=[];
        if(document.body.scrollWidth>innerWidth+1||document.body.scrollHeight>innerHeight+1)bad.push('body overflow');
        for(const el of document.querySelectorAll('button, input, article')){
          const {left,right,top,bottom}=el.getBoundingClientRect();
          if(left<0||top<0||bottom>innerHeight+1||right>innerWidth+1||el.scrollWidth>el.clientWidth+2)
            bad.push(el.id||el.outerHTML.slice(0,64));
        }
        return bad;
      });
      assert.deepEqual(issues,[],width+'×'+height+' '+JSON.stringify(issues));
    };
    const appearance=()=>page.evaluate(()=>{
      const style=s=>getComputedStyle(document.querySelector(s));
      return [style('main').backgroundImage.includes('data:image/webp;base64,'),
        style('.app-shell-left-panel').backgroundImage.includes('svg+xml'),
        style('.tracks [aria-current]').backgroundImage.includes('svg+xml'),
        style('#play').backgroundImage.includes('gradient'),
        style('.app-header-tint').backgroundImage.includes('svg+xml'),
        style('[data-message-author-role=assistant]').backgroundImage.includes('gradient')];
    });
    const click=s=>page.locator(s).click();
    const active=()=>page.getAttribute('.tracks [aria-current]','data-sound');
    const expectAudio=async n=>page.waitForFunction(n=>window.heard.length>=n,n);
    await fit(1366,768);assert.deepEqual(await appearance(),[true,true,true,true,true,true]);
    await shot('desktop');
    await click('#palette');assert.equal(await page.getAttribute('html','data-theme'),'light');
    await shot('light');
    await click('#orbit');assert.deepEqual(await appearance(),[true,false,false,false,false,false]);
    await shot('plain');
    await click('#palette');await click('#orbit');
    for(const [width,height] of [[1920,1080],[1280,720],[1024,768],[820,1180],[768,1024],[390,844],[375,667],[320,568]]){
      await fit(width,height);
      if(width===390)await shot('mobile');
    }
    assert.equal(await page.locator('.tracks button').count(),8);
    // Observe the actual Web Audio samples scheduled after explicit clicks.
    await page.evaluate(()=>{
      window.heard=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        start.apply(this,args);
        window.heard.push({sound:document.querySelector('.tracks [aria-current]').dataset.sound,
          duration:this.buffer.duration,channels:this.buffer.numberOfChannels});
      };
    });
    const select=async(i,count)=>{
      await click('[data-track="'+i+'"]');await expectAudio(count);
      assert.equal(await active(),keys[i]);
      await page.waitForSelector('canvas[data-sound="'+keys[i]+'"]');
      assert(await page.evaluate(()=>{
        const canvas=document.querySelector('canvas');
        const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        return data.some((v,i)=>i%4===3&&v>0);
      }));
    };
    for(let i=0;i<8;i++)await select(i,i+1);
    const heard=await page.evaluate(()=>window.heard);
    assert.deepEqual(heard.map(item=>item.sound),keys);
    heard.forEach(({sound,duration,channels})=>{
      assert.equal(channels,1);
      const wav=read('sounds/'+sound+'.wav');
      assert(Math.abs(duration-(wav.length-44)/48000)<.001);
    });
    await fit(1366,768);
    await page.locator('[data-track="7"]').press('ArrowDown');await expectAudio(9);assert.equal(await active(),'welcome');
    await page.locator('[data-track="0"]').press('ArrowUp');await expectAudio(10);assert.equal(await active(),'choose');
    await click('#pet');await expectAudio(11);
    await click('#next');await expectAudio(12);assert.equal(await active(),'welcome');
    await click('#prev');await expectAudio(13);assert.equal(await active(),'choose');
    await click('#mute');assert.equal(await page.inputValue('#gain'),'0');
    await click('#mute');assert.equal(await page.inputValue('#gain'),'52');
    await page.locator('#gain').press('ArrowLeft');assert.equal(await page.textContent('#amount'),'51%');
    await page.waitForSelector('#play[aria-label="播放音效"]');
    await click('#play');await expectAudio(14);
    await click('#play');assert.equal(await page.getAttribute('#play','aria-label'),'播放音效');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      window.framesSeen=new Set();
      new MutationObserver(()=>framesSeen.add(document.querySelector('canvas').dataset.frame))
        .observe(document.querySelector('canvas'),{attributes:true,attributeFilter:['data-frame']});
    });
    await click('.auto');await expectAudio(15);
    assert.equal(await page.getAttribute('.auto','data-active'),'true');
    await page.waitForFunction(()=>framesSeen.size===4);
    await expectAudio(16);
    if(process.argv.includes('--full')){
      await page.waitForSelector('.auto[data-active="false"]',{timeout:31000});
      const cycle=await page.evaluate(()=>window.heard.slice(14).map(item=>item.sound));
      assert.deepEqual(cycle,[keys[7],...keys.slice(0,7)]);
    }else{
      await click('.auto');
      assert.equal(await page.getAttribute('.auto','data-active'),'false');
    }
    assert.equal(await page.isVisible('#notice'),false);
    assert.deepEqual(errors,[]);
    console.log('Orbit preview OK: eight WAVs, animated cels, local controls, keyboard, production styles and nine viewports');
    console.log('Screenshots:',out);
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
