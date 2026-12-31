'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(root,file),'utf8');
const site=path.join(root,'dist/site');
const out=path.join(root,'test-results/buddy');
const fromSource=process.argv.includes('--source');

// An optional source-mode test exercises the same rig without first encoding
// the distribution ZIP files. The default test always uses the release pages.
function fixture(){
  const shell=require('../ui/shell.cjs');
  const {colors,nativeCodes,tracks,packs}=require('../theme/exports.cjs');
  const {art,quotes,prompts}=require('../theme/content.cjs');
  const {engine,documentPage}=require('../tools/companion.cjs');
  const {petArt}=require('../pet/painted.cjs');
  const data={colors,nativeCodes,tracks,packs,petArt,art,quotes,prompts};
  const css=['main','panels','mobile','studio','buddy'].map(n=>source('ui/'+n+'.css')).join('\n');
  const js=source('ui/app.js')+'\n'+source('ui/studio.js')+'\n'+engine();
  return {'index.html':shell({css,js,data}),'companion.html':documentPage()};
}
// Identify the eight real WAVs by their file digests. Let Chromium perform
// decoding, scheduling and playback; only observe the resulting source nodes.
async function observeSounds(page){
  const clips=['pat','bubble','flutter','land','purr','stardust','choose','welcome'];
  const hashes=Object.fromEntries(clips.map(name=>{
    const bytes=fs.readFileSync(path.join(root,'sounds',name+'.wav'));
    return [require('node:crypto').createHash('sha256').update(bytes).digest('hex'),name];
  }));
  assert.equal(Object.keys(hashes).length,8);
  await page.addInitScript(hashes=>{
    const names=new WeakMap();
    const decode=BaseAudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
    window.cues={played:[],decoded:[]};
    BaseAudioContext.prototype.decodeAudioData=async function(bytes){
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      const name=hashes[Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')];
      const buffer=await decode.call(this,bytes);
      names.set(buffer,name);
      cues.decoded.push(name);
      return buffer;
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args);
      cues.played.push(names.get(this.buffer));
    };
  },hashes);
}
async function soundTests(page){
  const toggle='[data-qx-toggle=sound]';
  const menu=()=>page.locator('#buddy-tool').click();
  const log=()=>page.evaluate(()=>window.cues);
  assert.deepEqual(await log(),{played:[],decoded:[]});
  await menu();assert.equal(await page.getAttribute(toggle,'aria-pressed'),'false');
  await page.locator(toggle).click();
  await page.reload();
  await menu();assert.equal(await page.getAttribute(toggle,'aria-pressed'),'true');
  assert.deepEqual(await log(),{played:[],decoded:[]});
  const expected=[];
  for(const [n,key] of [[24,'pat'],[9,'bubble'],[2,'flutter'],[4,'land'],[18,'purr'],[52,'stardust'],[7,'choose'],[39,'welcome']]){
    await page.locator('#qx-action').selectOption(String(n));
    expected.push(key);
    await page.waitForFunction(n=>cues.played.length>=n,expected.length);
    await page.waitForTimeout(225);
  }
  assert.deepEqual(await log(),{played:expected,decoded:expected});
  // Repeated clicks, including while a sample is active, must not stack.
  await page.evaluate(()=>{
    const select=document.querySelector('#qx-action');
    for(let i=0;i<6;i++)select.dispatchEvent(new Event('change'));
  });
  await page.waitForTimeout(85);
  assert.deepEqual((await log()).played,expected);
  await page.locator('#qx-close').click();
  const hit=page.locator('#qx-hit');
  for(let i=0;i<4;i++){
    await hit.press('Enter');
    await page.waitForFunction(n=>cues.played.length>=n,i+9);
    await page.waitForTimeout(225);
  }
  const {played,decoded}=await log();
  assert.equal(played.length,12);assert.equal(decoded.length,8);
  for(let i=8;i<12;i++){
    assert(['pat','purr','bubble'].includes(played[i]));
    assert.notEqual(played[i],played[i-1]);
  }
  await menu();
  await page.locator('[data-qx-toggle=paused]').click();
  await page.locator('#qx-action').selectOption('52');
  await page.locator('[data-qx-toggle=paused]').click();
  await page.locator(toggle).click();
  await page.locator('#qx-action').selectOption('9');
  await page.waitForTimeout(100);
  assert.deepEqual((await log()).played,played);
  console.log('Launcher audio: eight offline WAVs decoded once, opt-in persisted, rapid repeats suppressed and head pats varied');
}
// Advance the real offline companion, including its image decoder, without
// waiting several minutes. Only the animation clock is synthetic.
async function shuffleTests(page){
  await page.addInitScript(()=>{
    let now=1,serial=0;
    const pending=new Map();
    performance.now=()=>now;
    window.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial};
    window.cancelAnimationFrame=id=>pending.delete(id);
    window.step=ms=>{
      now+=ms;
      const callbacks=[...pending.values()];
      pending.clear();
      for(const callback of callbacks)callback(now);
    };
  });
  await page.reload();
  const moves=require('../pet/catalog.cjs').packs.flatMap(p=>p.actions);
  const art=require('../pet/painted.cjs').petArt.actions;
  await page.evaluate(async ([moves,art])=>{
    const host=document.querySelector('#qx-buddy'),canvas=document.querySelector('#qx-canvas');
    const fire=(type,value)=>window.fire({type,value});
    const expect=(value,want)=>{
      if(value!==want)throw Error('Expected '+want+', got '+value);
    };
    const action=()=>Number(host.dataset.action);
    const advance=ms=>{step(0);for(let t=0;t<ms;t+=80)step(Math.min(80,ms-t))};
    async function sweep(library,painted){
      const current=painted?()=>Number(host.dataset.row):action;
      const seen=new Set();
      step(0);
      for(let i=0;i<library.length;i++){
        const id=current(),cycle=library[id][1];
        if(seen.has(id))throw Error('Repeated action '+id);
        seen.add(id);
        const prefix=painted?'art-'+id:'move-'+id+'-';
        if(!canvas.dataset.figure?.startsWith(prefix)){
          await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('Missing '+prefix)),4000);
            canvas.addEventListener('qunxing:art-ready',()=>{clearTimeout(timeout);resolve()},{once:true});
          });
        }
        const frames=new Set();
        let duration=0;
        while(current()===id&&duration<11000){
          if(!canvas.dataset.figure.startsWith(prefix))throw Error('Stale sprite '+canvas.dataset.figure);
          frames.add(canvas.dataset.figure);
          step(80);duration+=80;
        }
        expect(frames.size,painted?1:4);
        expect(duration,Math.ceil(Math.ceil(6000/cycle)*cycle/80)*80);
      }
      expect(seen.size,library.length);
    }
    expect(host.dataset.shuffle,'true');
    expect(action(),36);
    fire('sound',true);
    await sweep(moves,false);
    expect(cues.decoded.length,0);
    fire('sound',false);
    const idle=action();
    for(const [type,on,off,expected] of [
      ['pause',true,false,idle],['state','tool','idle',43],['walking',-1,0,38],
      ['edge','right','none',49],['shuffle',false,true,36]
    ]){
      fire(type,on);advance(12000);expect(action(),expected);
      fire(type,off);expect(action(),idle);
    }
    const manual=idle===47?51:47;
    fire('action',manual);advance(2400);expect(action(),manual);
    advance(200);expect(action(),idle);
    fire('art',true);
    await sweep(art,true);
  },[moves,art]);
  console.log('Automatic playback: 54 unique moves, 216 painted frames, 9 illustrations, full cycles and interruption recovery verified');
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  if(fromSource)await Promise.all([require('../tools/painted.cjs').prepare(),require('../tools/cels.cjs').prepareBrowser()]);
  const local=fromSource?fixture():{};
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||
    ['/usr/bin/chromium','/usr/bin/google-chrome'].find(p=>fs.existsSync(p)),headless:true});
  const errors=[];
  try{
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1440,height:900},reducedMotion:'no-preference'});
    const page=await context.newPage();
    page.setDefaultTimeout(14000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',c=>{if(c.type()==='error')errors.push(c.text())});
    const base='http://127.0.0.1/';
    await page.route('**/*',async route=>{
      const url=route.request().url();
      if(!url.startsWith(base)){errors.push('Unexpected request '+url);return route.abort()}
      const name=url.slice(base.length);
      if(local[name])return route.fulfill({contentType:'text/html; charset=utf-8',body:local[name]});
      if(fromSource&&name==='media/emblem.svg'){
        const svg=require('../ui/art.cjs').emblem.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
        return route.fulfill({contentType:'image/svg+xml',body:svg});
      }
      if(fromSource&&/^media\/[a-z]+\.webp$/.test(name)){
        const original=path.join(root,'artwork',path.basename(name,'.webp')+'.png');
        if(fs.existsSync(original))return route.fulfill({path:original});
      }
      const p=path.resolve(site,name);
      if(!p.startsWith(site+path.sep)||!fs.existsSync(p)){
        errors.push('Missing '+name);return route.fulfill({status:404});
      }
      return route.fulfill({path:p});
    });
    await observeSounds(page);
    await page.addInitScript(()=>{
      // A recorder substitutes for the isolated desktop bridge. Its messages
      // are identical to those emitted by preload.cjs.
      const messages=[];
      window.records=messages;
      window.qunxingDesktop={
        drag:stage=>messages.push(['drag',stage]),menu:()=>messages.push(['menu']),
        quit:()=>messages.push(['quit']),hit:on=>messages.push(['hit',on]),
        onEvent:fn=>{window.fire=fn}
      };
      document.addEventListener('click',e=>{
        if(e.target.closest('a')?.protocol==='codex:')e.preventDefault();
      },true);
    });
    const state=()=>page.getAttribute('#qx-buddy','data-action');
    const mode=()=>page.getAttribute('#qx-buddy','data-mode');
    const row=()=>page.getAttribute('#qx-buddy','data-row');
    const style=()=>page.getAttribute('#qx-buddy','data-art');
    const shuffle=()=>page.getAttribute('#qx-buddy','data-shuffle');
    const shuffleButton='[data-qx-toggle=shuffle]';
    const click=sel=>page.locator(sel).first().click();
    const snap=async name=>page.screenshot({path:path.join(out,(fromSource?'source-':'')+name+'.png')});
    const size=async(width,height)=>{
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    };
    const stable=async()=>{await page.waitForSelector('#qx-buddy[data-action="36"]');await page.evaluate(()=>document.fonts.ready)};
    const focus=async phase=>page.evaluate(phase=>window.dispatchEvent(new CustomEvent('qunxing:focus',{detail:{phase}})),phase);
    const drag=async(x,y,afterLift)=>{
      const rect=await page.locator('#qx-hit').boundingBox();
      await page.mouse.move(Math.max(2,rect.x+rect.width*.5),rect.y+rect.height*.5);
      await page.mouse.down();await page.mouse.move(x,y,{steps:5});
      assert.equal(await state(),'48');
      if(afterLift)await afterLift();
      await page.mouse.up();
    };
    const layout=async()=>{
      const issues=await page.evaluate(()=>{
        const bad=[];
        const hit=document.querySelector('#qx-hit').getBoundingClientRect();
        const dialog=document.querySelector('#buddy-dialog[open]');
        if(document.documentElement.scrollWidth>innerWidth)bad.push('horizontal page scroll');
        if(!dialog){
          const composer=document.querySelector('.composer').getBoundingClientRect();
          if(Math.abs(hit.bottom-composer.top)>4)bad.push('not perched '+hit.bottom+' vs '+composer.top);
          for(const el of document.querySelectorAll('.saying,#welcome,.actions,.composer textarea,.composer button')){
            const r=el.getBoundingClientRect();
            const overlap=Math.min(hit.right,r.right)-Math.max(hit.left,r.left);
            if(overlap>3&&Math.min(hit.bottom,r.bottom)>Math.max(hit.top,r.top)+3)bad.push('obscured '+(el.id||el.className)+' by '+overlap+'px');
          }
        }else{
          for(const el of dialog.querySelectorAll('button,select,a,.qx-scroller')){
            const r=el.getBoundingClientRect();
            if(r.left<0||r.right>innerWidth+1||el.clientWidth+2<el.scrollWidth)bad.push('dialog '+el.innerText.slice(0,18)+' '+JSON.stringify([el.className,r.left,r.right,el.clientWidth,el.scrollWidth,getComputedStyle(el).display]));
          }
        }
        return bad;
      });
      assert.equal(issues.length,0,page.viewportSize().width+'px '+issues.join('\n'));
    };
    await page.goto(base+'index.html');await stable();
    assert.equal(await mode(),'perch');assert.equal(await shuffle(),'true');
    assert.equal(await style(),'false');assert.equal(await row(),null);
    await page.waitForSelector('#qx-canvas[data-figure^="move-36-"]');
    const sizes=[[320,568],[360,720],[390,844],[500,800],[680,790],[681,760],[768,980],[881,750],[1010,690],[1280,720],[1366,768],[1440,900],[1920,1080]];
    for(const [w,h] of sizes){
      await size(w,h);await layout();
      if([390,881,1440].includes(w))await snap('home-'+w);
    }
    await size(390,844);
    await click('#qx-hit');
    await page.waitForTimeout(310);
    const bubble=await page.locator('#qx-bubble').boundingBox();
    const pet=await page.locator('#qx-hit').boundingBox();
    assert(bubble&&bubble.x>=0&&bubble.x+bubble.width<pet.x);
    await snap('mobile-touch');
    await size(1440,900);
    await click('#buddy-tool');
    assert(await page.isVisible('#buddy-dialog'));
    assert.equal(await page.getAttribute(shuffleButton,'aria-pressed'),'true');
    assert.match(await page.textContent('#qx-shuffle-hint'),/54/);
    assert.equal(await page.locator('#qx-action option').count(),54);
    await click('[data-qx-art=true]');
    assert.match(await page.textContent('#qx-shuffle-hint'),/9/);
    assert.equal(await page.locator('#qx-action option').count(),9);
    await click('[data-qx-art=false]');
    assert.equal(await page.locator('#qx-action option').count(),54);
    for(const [w,h] of [[320,568],[390,844],[500,700],[1440,900]]){
      await size(w,h);
      if([320,390,1440].includes(w))await snap('panel-'+w);
      await layout();
    }
    await click('[data-qx-play="51"]');
    assert.equal(await state(),'51');
    await page.locator('#qx-action').selectOption('53');assert.equal(await state(),'53');
    assert.equal(await page.getAttribute('.qx-bottom a','href'),'qunxing.html#action-53');
    await page.locator('#qx-action').selectOption('41');
    // When motion is disabled, the asynchronous first image must appear in
    // the preview without needing a timer or another interaction.
    await click('[data-qx-toggle=paused]');
    await page.evaluate(()=>{window.previousPose=document.querySelector('#qx-canvas').toDataURL()});
    await click('[data-qx-art=true]');
    assert.equal(await style(),'true');assert.equal(await row(),'5');
    assert.equal(await page.locator('#qx-action option').count(),9);
    await page.waitForFunction(()=>{
      const c=document.querySelector('#qx-canvas'),image=c.toDataURL();
      return image!==window.previousPose&&image.length>4000&&document.querySelector('#qx-thumb').toDataURL()===image;
    });
    for(let i=0;i<9;i++){
      await page.locator('#qx-action').selectOption(String(i));
      assert.equal(await row(),String(i));
      assert.equal(await page.getAttribute('.qx-bottom a','href'),'qunxing.html#art-'+i);
      assert.equal(await page.textContent('#qx-name'),await page.textContent('#qx-action option:checked'));
      assert((await page.textContent('#qx-line')).trim().length>0);
    }
    await click('#qx-random');assert.notEqual(await row(),'8');
    await click('[data-qx-play="9"]');assert.equal(await row(),'1');
    await click('[data-qx-play="47"]');assert.equal(await row(),'4');
    await size(390,844);await layout();await snap('painted-panel');
    await click('[data-qx-toggle=paused]');await click('#qx-close');
    await page.waitForSelector('#qx-hit');
    await click('#qx-hit');assert.equal(await row(),'4');
    await page.locator('#draft').fill('sample');
    assert.equal(await row(),'7');
    await size(1440,900);
    await click('#buddy-tool');await click('[data-qx-toggle=paused]');
    await click(shuffleButton);assert.equal(await shuffle(),'false');
    await click('[data-qx-toggle=bubbles]');
    await click('[data-qx-toggle=hidden]');
    await click('#qx-close');assert(await page.isHidden('#qx-buddy'));
    await page.reload();
    await click('#buddy-tool');
    assert.equal(await page.getAttribute(shuffleButton,'aria-pressed'),'false');
    assert.equal(await page.getAttribute('[data-qx-toggle=paused]','aria-pressed'),'true');
    assert.equal(await page.getAttribute('[data-qx-toggle=bubbles]','aria-pressed'),'false');
    assert.equal(await page.getAttribute('[data-qx-art=true]','aria-pressed'),'true');
    assert.equal(await style(),'true');assert.equal(await row(),'0');
    await click('[data-qx-art=false]');
    assert.equal(await page.locator('#qx-action option').count(),54);
    assert.equal(await style(),'false');assert.equal(await row(),null);
    await page.evaluate(()=>{
      const old=JSON.parse(localStorage.getItem('qunxing:buddy:v1'));
      delete old.shuffle;
      localStorage.setItem('qunxing:buddy:v1',JSON.stringify(old));
    });
    await page.reload();await click('#buddy-tool');
    assert.equal(await shuffle(),'true');
    assert.equal(await page.getAttribute('[data-qx-toggle=paused]','aria-pressed'),'true');
    assert.equal(await style(),'false');assert.equal(await row(),null);
    await click('#qx-reset');
    assert.equal(await style(),'false');assert.equal(await row(),null);
    await click('[data-qx-mode=edge]');await click('#qx-close');
    assert.equal(await mode(),'edge');assert.equal(await state(),'49');
    await page.waitForTimeout(430);
    await snap('edge');
    for(const [w,h] of sizes){
      await size(w,h);
      const clashes=await page.evaluate(()=>{
        const hit=document.querySelector('#qx-hit').getBoundingClientRect();
        return Array.from(document.querySelectorAll('#main button,#draft')).flatMap(el=>{
          const b=el.getBoundingClientRect();
          if(!b.width||!b.height||hit.left>=b.right||hit.right<=b.left||hit.top>=b.bottom||hit.bottom<=b.top)return [];
          return [{control:el.id||el.className,box:b.toJSON(),hit:hit.toJSON()}];
        });
      });
      assert.equal(clashes.length,0,w+'px edge position hides an action '+JSON.stringify(clashes));
      if(w===390){
        await click('#qx-hit');
        const tip=await page.locator('#qx-bubble').boundingBox();
        const tile=await page.locator('.tile').last().boundingBox();
        assert(tip.y>=tile.y+tile.height);
        await snap('edge-mobile');
      }
    }
    await size(1440,900);
    await click('#buddy-tool');await click('#qx-reset');await click('[data-qx-art=false]');await click('#qx-close');
    await stable();
    await page.locator('#draft').fill('test');
    assert.equal(await state(),'43');assert.equal(await page.inputValue('#draft'),'test');
    await click('[data-action=save]');assert.equal(await state(),'40');
    await page.locator('#draft').press('Control+s');assert.equal(await state(),'40');
    await page.locator('#draft').press('Control+Enter');
    assert(await page.isVisible('#sheet[data-sheet=launch]'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#qx-buddy[data-action="39"]');
    await focus('start');assert.equal(await state(),'43');
    await focus('pause');assert.equal(await state(),'42');
    await focus('resume');assert.equal(await state(),'43');
    await focus('complete');assert.equal(await state(),'40');
    await focus('reset');assert.equal(await state(),'36');
    await page.locator('#qx-hit').click({button:'right'});
    assert(await page.isVisible('#buddy-dialog'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#qx-hit',{state:'visible'});
    const rect=await page.locator('#qx-canvas').boundingBox();
    for(const [x,y,n] of [[.5,.23,46],[.5,.45,45],[.3,.61,52],[.5,.61,47],[.5,.85,40]]){
      await page.waitForTimeout(350);
      await page.mouse.click(rect.x+rect.width*x,rect.y+rect.height*y);
      assert.equal(await state(),String(n));
      assert(await page.isVisible('#qx-bubble'));
    }
    await page.waitForTimeout(365);
    await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);
    await page.mouse.down();await page.waitForTimeout(590);assert.equal(await state(),'46');await page.mouse.up();
    await page.mouse.dblclick(rect.x+rect.width*.5,rect.y+rect.height*.5);
    assert.equal(await state(),'53');
    await drag(4,395);
    assert.equal(await mode(),'edge');assert.equal(await page.getAttribute('#qx-buddy','data-side'),'left');
    await page.waitForTimeout(435);
    await drag(905,201);
    assert.equal(await mode(),'free');
    await page.waitForTimeout(450);
    const dock=await page.locator('#perch').boundingBox();
    const bb=await page.locator('#qx-canvas').boundingBox();
    await drag(dock.x,dock.y-bb.height*.431);
    assert.equal(await mode(),'perch');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForTimeout(200);
    await click('#qx-hit');
    const a=await page.locator('#qx-canvas').evaluate(c=>c.toDataURL());
    await page.waitForTimeout(280);
    assert.equal(await page.locator('#qx-canvas').evaluate(c=>c.toDataURL()),a);
    assert.equal(await page.inputValue('#draft'),'test');
    console.log('Launcher companion: 54 actions, 9 illustrations, placement, gestures, drag, focus, preferences and reduced motion verified');

    await page.emulateMedia({reducedMotion:'no-preference'});
    await soundTests(page);
    await size(200,250);
    await page.goto(base+'companion.html');await stable();
    const event=async(type,value)=>page.evaluate(x=>window.fire(x),{type,value});
    assert.equal(await style(),'false');assert.equal(await row(),null);
    await event('art',false);assert.equal(await style(),'false');
    await event('sound',true);
    for(const [s,index] of Object.entries({idle:36,thinking:42,tool:43,waiting:42,done:40,interrupt:41,rest:50})){
      await event('state',s);assert.equal(await state(),String(index));
    }
    await event('state','idle');
    await event('walking',1);assert.equal(await state(),'37');
    await event('walking',-1);assert.equal(await state(),'38');
    await event('walking',0);assert.equal(await state(),'36');
    await event('pointer',{x:0,y:0});await event('pointer',{x:.5,y:.62});
    const hits=await page.evaluate(()=>window.records.filter(r=>r[0]==='hit').map(r=>r[1]));
    assert.deepEqual(hits,[false,true]);
    assert.deepEqual(await page.evaluate(()=>cues.decoded),[]);
    await drag(85,182,()=>page.waitForFunction(()=>cues.played[0]==='flutter'));
    await page.waitForFunction(()=>cues.played.length>=2);
    assert.deepEqual(await page.evaluate(()=>cues.played),['flutter','land']);
    await event('sound',false);
    assert.deepEqual(await page.evaluate(()=>[...new Set(window.records.filter(r=>r[0]==='drag').map(r=>r[1]))]),['start','move','end']);
    await event('edge','left');assert.equal(await state(),'49');
    await event('edge','right');assert(await page.locator('#qx-buddy').evaluate(e=>e.classList.contains('qx-flipped')));
    await event('edge','none');
    await event('bubbles',false);await event('action',53);assert(await page.isHidden('#qx-bubble'));
    await event('bubbles',true);await event('action',51);assert.equal(await state(),'51');
    assert(await page.isVisible('#qx-bubble'));
    await event('action',-1);assert.equal(await state(),'51');
    await snap('desktop-feed');
    await event('state','idle');
    await event('art',true);assert.equal(await style(),'true');assert.equal(await row(),'0');
    for(const [s,index] of Object.entries({tool:7,waiting:0,done:4,interrupt:5,rest:6,idle:0})){
      await event('state',s);assert.equal(await row(),String(index));
    }
    for(let i=0;i<9;i++){
      await event('painting',i);assert.equal(await row(),String(i));
    }
    await event('painting',-1);await event('painting',9);assert.equal(await row(),'8');
    await snap('desktop-painted');
    await event('art',false);assert.equal(await style(),'false');assert.equal(await row(),null);
    await page.locator('#qx-hit').click({button:'right'});await page.keyboard.press('Escape');
    assert(await page.evaluate(()=>window.records.some(r=>r[0]==='menu')&&window.records.some(r=>r[0]==='quit')));
    await shuffleTests(page);
    assert.equal(errors.length,0,errors.join('\n'));
    console.log('Transparent companion: 7 native states, alpha hit-test, drag, menus, mirroring and exit verified');
  }finally{
    if(errors.length)console.error(errors);
    await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
