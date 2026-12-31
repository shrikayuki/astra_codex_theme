'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawn, spawnSync } = require('node:child_process');
const { EventEmitter } = require('node:events');
const { createInterface } = require('node:readline');
const JSZip = require('jszip');
const { workArea, geometry, resize, pointer, snap, accept, options, scales } = require('../desktop/geometry.cjs');
const { events, makeHandlers } = require('../desktop/hooks.cjs');
const { watcher, readPhase } = require('../desktop/relay.cjs');
const { buildPlan, assets, archiveInfo, runtimeBytes, sha256 } = require('../tools/desktop.cjs');
const root = path.resolve(__dirname,'..');
const desktop = path.join(root,'desktop');
const out = path.join(root,'test-results/desktop');
const dist = (...paths) => path.join(root,'dist',...paths);
fs.mkdirSync(out,{recursive:true});
const temp = fs.mkdtempSync(path.join(out,'qa-'));
const read = file => fs.readFileSync(file,'utf8');
const env = (home,config) => ({...process.env,
  HOME:home, USERPROFILE:home, CODEX_HOME:config,
  XDG_CONFIG_HOME:path.join(home,'config'), XDG_CACHE_HOME:path.join(home,'cache')});

function geometryTests() {
  const left = {x:-1920, y:20, width:1920, height:1060};
  const right = {x:0, y:0, width:1500, height:970};
  const small = {x:-12, y:-56, width:140, height:360};
  assert.equal(workArea({workArea:left,bounds:right}),left);
  assert.equal(workArea({workArea:{width:0,height:0},bounds:right}),right);
  assert(geometry(workArea({}),100).width>0);
  for (const area of [left,right,small]) {
    for (const size of scales) {
      for (const anchor of [{x:40000,y:-5000},{x:-2500,y:10},{x:600,y:830},{}]) {
        const box = geometry(area,size,anchor);
        assert(box.x>=area.x && box.x+box.width<=area.x+area.width);
        assert(box.y>=area.y && box.y+box.height<=area.y+area.height);
        assert.equal(pointer(box,{x:box.x-1,y:box.y}),null);
        assert.equal(pointer(box,{x:box.x,y:box.y+box.height}),null);
        assert.deepEqual(pointer(box,{x:box.x+box.width/2,y:box.y+box.height/2}),{x:.5,y:.5});
      }
    }
  }
  const box = geometry(left,100,{x:-1000,y:360});
  assert.deepEqual(box,{x:-1000,y:360,width:200,height:250});
  assert.equal(snap(left,box),'none');
  const larger = resize(left,box,150,'none');
  assert.equal(larger.x+larger.width/2,box.x+box.width/2);
  assert.equal(larger.y+larger.height,box.y+box.height);
  assert.equal(snap(left,{...box,x:-1915}),'left');
  assert.equal(snap(left,{...box,x:-215}),'right');
  assert.deepEqual(options({x:NaN,y:'0',edge:'junk',size:-1,pause:1,painted:'true'}),options());
  assert.equal(options().sound,false);
  assert.equal(options({sound:true}).sound,true);
  assert.equal(options({sound:'true'}).sound,false);
  assert.equal(options().painted,false);
  assert.equal(options({painted:true}).painted,true);
  assert.equal(options({painted:false}).painted,false);
  assert.equal(options({size:125,painted:true}).shuffle,true);
  assert.equal(options({shuffle:false}).shuffle,false);
  assert.equal(options({shuffle:'false'}).shuffle,true);
  console.log('Desktop bounds, edge snapping, size changes and transparent hit coordinates OK');
}

function packagingTests() {
  assert.deepEqual(buildPlan([]),{windows:['x64','arm64'],electron:['source','linux-x64']});
  assert.deepEqual(buildPlan(['win32-arm64']),{windows:['arm64'],electron:[]});
  assert.deepEqual(buildPlan(['win32-x64','linux-x64','win32-x64']),{windows:['x64'],electron:['linux-x64']});
  assert.deepEqual(buildPlan(['source']),{windows:[],electron:['source']});
  assert.throws(()=>buildPlan(['win32-ia32']),/Unknown desktop target/);
  assert.throws(()=>runtimeBytes('win32-x64'),/Unsupported platform/);
  const {themes} = require('../desktop/menu.cjs');
  const {nativeCodes} = require('../theme/exports.cjs');
  assert.deepEqual(themes.map(t=>t.code),Object.values(nativeCodes.Windows));
}

function bridgeTests() {
  let exposed;
  const messages = [], ipc = Object.assign(new EventEmitter(), {send:(...a) => messages.push(a)});
  const sandbox = {process:{argv:['--qunxing-art=0']},require:name => {
    assert.equal(name,'electron');
    return {ipcRenderer:ipc,contextBridge:{exposeInMainWorld:(key,v) => {
      assert.equal(key,'qunxingDesktop'); exposed=v;
    }}};
  }};
  vm.runInNewContext(read(path.join(desktop,'preload.cjs')),sandbox);
  assert.deepEqual(Object.keys(exposed).sort(),['config','drag','hit','menu','onEvent','quit']);
  assert.deepEqual({...exposed.config},{painted:false,shuffle:true});
  sandbox.process.argv=['--qunxing-art=1','--qunxing-shuffle=0'];
  vm.runInNewContext(read(path.join(desktop,'preload.cjs')),{...sandbox});
  assert.deepEqual({...exposed.config},{painted:true,shuffle:false});
  exposed.drag('unknown');exposed.drag('start');exposed.drag('move');exposed.drag('end');
  exposed.hit('false');exposed.hit(false);exposed.menu();exposed.quit();
  assert.deepEqual(messages,[['qx:drag','start'],['qx:drag','move'],['qx:drag','end'],['qx:hit',false],['qx:menu'],['qx:quit']]);
  const received = [];
  const unsubscribe = exposed.onEvent((...args) => received.push(args));
  ipc.emit('qx:event',{secret:1},{type:'state',value:'done'});unsubscribe();
  ipc.emit('qx:event',null,{type:'state',value:'waiting'});
  assert.deepEqual(received,[[{type:'state',value:'done'}]]);
  const url='qunxing://local/companion.html', frame={url};
  const contents={isDestroyed:()=>false,mainFrame:frame};
  assert(accept({sender:contents,senderFrame:frame},contents,url));
  assert(!accept({sender:{},senderFrame:frame},contents,url));
  assert(!accept({sender:contents,senderFrame:{url}},contents,url));
  assert(!accept({sender:contents,senderFrame:frame},contents,'https://unexpected.example'));
  console.log('Sandbox IPC surface, owner and main-frame allowlist OK');
}

function relayTests() {
  let now=1_000_000, event = {at:now-45000,phase:'tool'};
  const seen = [];
  const step = watcher(state=>seen.push(state),()=>now,()=>event);
  step();
  assert.deepEqual(seen,[]);
  event = {at:++now,phase:'waiting'};
  step(); step();
  event = {at:++now,phase:'done'};step();
  now += 5500;step();step();
  assert.deepEqual(seen,['waiting','done','idle']);
  const stale = path.join(temp,'unknown');
  fs.writeFileSync(stale,'bad window');
  assert.equal(readPhase(stale),null);
  fs.writeFileSync(stale,'WARNING: too long for a phase');
  assert.equal(readPhase(stale),null);
}

function hooksTests() {
  const home = path.join(temp,"private 空格 ' test");
  const cfg = path.join(home,'codex');
  const config = path.join(cfg,'hooks.json');
  const marker = path.join(home,'.qunxing-codex','phase');
  const where = path.join(desktop,'hooks.cjs');
  fs.mkdirSync(cfg,{recursive:true});
  const vars = env(home,cfg);
  const run = (executable,args,opts = {}) => {
    const output = spawnSync(executable,args,{cwd:temp,encoding:'utf8',env:vars,timeout:12000,...opts});
    if (output.error) throw output.error;
    return output;
  };
  const manage = (action,shouldSucceed=true) => {
    const result = run(process.execPath,[where,action]);
    assert.equal(result.status===0,shouldSucceed,result.stdout+result.stderr);
    return result.stdout;
  };
  assert.match(manage('status'),/尚未安装/);
  assert.equal(Object.keys(JSON.parse(manage('preview'))).length,8);
  assert(!fs.existsSync(config));
  manage('install');
  assert(fs.existsSync(config));
  const first = read(config);
  manage('install');assert.equal(read(config),first);
  const input = JSON.stringify({prompt:'SENSITIVE_CONTENT',last_assistant_message:'SENSITIVE_CONTENT',tool_name:'SENSITIVE_CONTENT',transcript_path:'/never-read'});
  for (const [key,phase] of Object.entries(events)) {
    const def = JSON.parse(first).hooks[key][0].hooks[0];
    assert.equal(def.type,'command');assert.equal(def.timeout,3);
    assert.equal(Boolean(def.async), key!=='SessionEnd');
    const fired = run(def.command,[],{input,shell:true});
    assert.equal(fired.status,0,fired.stderr);
    assert.equal(fired.stderr,'');
    assert.deepEqual(JSON.parse(fired.stdout),{});
    assert.equal(read(marker),phase);
    assert.equal(readPhase(marker).phase,phase);
    assert.deepEqual(fs.readdirSync(path.dirname(marker)),['phase']);
  }
  manage('remove');
  assert(!fs.existsSync(config));manage('remove');
  const original = {description:'do not change',hooks:{
    PreToolUse:[{matcher:'Bash',hooks:[{type:'command',command:'my-hook --keep'}]}],
    Stop:[],Other:[]}};
  const before = '\ufeff' + JSON.stringify(original,null,4).replaceAll('\n','\r\n') + '\r\n';
  fs.writeFileSync(config,before);
  manage('install');manage('status');manage('remove');
  assert.equal(read(config),before);
  manage('install');
  const data = JSON.parse(read(config));
  assert.deepEqual(data.hooks.PreToolUse[0],original.hooks.PreToolUse[0]);
  data.hooks.PreToolUse[1].hooks.push({type:'command',command:'my-new-hook'});
  data.hooks.PostCompact=[{hooks:[{type:'command',command:'another hook'}]}];
  fs.writeFileSync(config,JSON.stringify(data));
  manage('remove');
  const keep = JSON.parse(read(config));
  assert.deepEqual(keep.hooks.PostCompact,data.hooks.PostCompact);
  assert.deepEqual(keep.hooks.PreToolUse[1],{hooks:[{type:'command',command:'my-new-hook'}]});
  assert.deepEqual(keep.hooks.Stop,[]);
  assert(!read(config).includes('qunxing-v3'));
  fs.writeFileSync(config,'{bad-json');manage('install',false);assert.equal(read(config),'{bad-json');
  const badUtf8 = Buffer.from([123,34,97,34,58,34,255,34,125]);
  fs.writeFileSync(config,badUtf8);manage('install',false);
  assert.deepEqual(fs.readFileSync(config),badUtf8);
  fs.writeFileSync(config,'{"hooks":{"SessionEnd":true}}');manage('install',false);
  fs.writeFileSync(config,before);manage('install');
  const edited = read(config).replace('pulse.cjs','someone-else.cjs');
  fs.writeFileSync(config,edited);manage('remove',false);
  assert.equal(read(config),edited);
  if (process.platform!=='win32') {
    const linkHome=path.join(temp,'symlink');
    fs.mkdirSync(linkHome);
    fs.symlinkSync(config,path.join(linkHome,'hooks.json'));
    vars.CODEX_HOME=linkHome;
    manage('install',false);assert.equal(read(config),edited);
    const dirLink = path.join(temp,'directory-link');
    fs.symlinkSync(cfg,dirLink,'dir');
    vars.CODEX_HOME=dirLink;
    manage('remove',false);assert.equal(read(config),edited);
  }
  const exe='C:\\Program Files\\nodejs\\node.exe';
  const script="C:\\Users\\A B' C\\pulse.cjs";
  assert.equal(makeHandlers(exe,script,'cmd').Stop.command,'"'+exe+'" "'+script+'" done');
  assert.equal(makeHandlers(exe,script,'ps').Stop.command,"& '"+exe+"' '"+script.replaceAll("'","''")+"' done");
  assert.throws(()=>makeHandlers(exe,'file%USERPROFILE%','cmd'));
  console.log('Hooks: isolated home, 8 phases, discarded stdin, BOM + CRLF restore, concurrent edits and guardrails OK');
}

// Exercise Codex's own parser without trusting hooks, sending prompts, opening
// a listening socket, using an existing profile or passing API credentials.
async function codexTests() {
  const home = path.join(temp,'local-codex-profile');
  const config = path.join(home,'codex');
  fs.mkdirSync(config,{recursive:true});
  const vars = {HOME:home, USERPROFILE:home, CODEX_HOME:config, PATH:process.env.PATH};
  const installed = spawnSync(process.execPath,[path.join(desktop,'hooks.cjs'),'install'],
    {cwd:home, env:vars, encoding:'utf8', timeout:5000});
  assert.equal(installed.status,0,installed.stderr);
  const child = spawn(process.env.QUNXING_CODEX || 'codex',
    ['app-server','--stdio','-c','analytics.enabled=false'],
    {cwd:home, env:vars, stdio:['pipe','pipe','ignore']});
  const timer = setTimeout(()=>child.kill(),20000);
  const input = createInterface({input:child.stdout});
  const send = message => child.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
  try {
    await new Promise((resolve,reject)=>{
      child.on('error',reject);
      child.stdin.on('error',reject);
      child.on('exit',()=>reject(Error('Codex stopped before hooks/list returned.')));
      input.on('line',line=>{
        try {
          const reply = JSON.parse(line);
          if (reply.id===1) {
            assert(!reply.error,JSON.stringify(reply.error));
            send({method:'initialized',params:{}});
            send({id:2,method:'hooks/list',params:{cwds:[home]}});
          }
          if (reply.id!==2) return;
          assert(!reply.error,JSON.stringify(reply.error));
          const {errors,warnings,hooks} = reply.result.data[0];
          assert.deepEqual(errors,[]);
          assert.deepEqual(warnings,[]);
          const ours=hooks.filter(h=>h.source==='user');
          const lower = key=>key[0].toLowerCase()+key.slice(1);
          assert.deepEqual(ours.map(h=>h.eventName).sort(),Object.keys(events).map(lower).sort());
          assert(ours.every(h=>h.trustStatus==='untrusted' && h.timeoutSec===3));
          resolve();
        } catch (error) { reject(error); }
      });
      send({id:1,method:'initialize',params:{
        clientInfo:{name:'qunxing-desktop-test',version:'1.0'},capabilities:{experimentalApi:true}
      }});
    });
  } finally {
    clearTimeout(timer);
    input.close();
    child.stdin.end();
    const stop = setTimeout(()=>child.kill(),3000);
    stop.unref();
    child.once('exit',()=>clearTimeout(stop));
  }
  console.log('Codex app-server hooks/list accepted all 8 handlers without granting trust');
}

async function archiveTests() {
  const html = fs.readFileSync(dist('site','companion.html'));
  const expected = await assets(html);
  for (const target of ['source','linux-x64']) {
    const {name,prefix,appPath,binary} = archiveInfo(target);
    const file = dist(name+'.zip');
    const zip = await JSZip.loadAsync(fs.readFileSync(file),{checkCRC32:true});
    for (const [key,data] of Object.entries(expected)) {
      assert.deepEqual(await zip.file(appPath+key).async('nodebuffer'),data,key);
    }
    assert.equal(await zip.file(prefix+'README.md').async('string'),read(path.join(desktop,'README.md')));
    assert(!Object.keys(zip.files).some(f=>f.endsWith('.exe')));
    assert(Object.keys(zip.files).every(f=>f.startsWith(prefix)&&!f.includes('..')&&!f.includes('\\')));
    if (target === 'source') assert(zip.file(prefix+'package-lock.json'));
    else {
      const vendor = await JSZip.loadAsync(runtimeBytes(target));
      const exe = 'electron';
      for (const picture of ['moonrise','astral','starlight']) {
        const data=await zip.file(prefix+'wallpapers/'+picture+'.png').async('nodebuffer');
        assert.equal(sha256(data),sha256(fs.readFileSync(path.join(root,'artwork',picture+'.png'))));
      }
      assert(!zip.file(prefix+'resources/default_app.asar'));
      for (const [name,entry] of Object.entries(vendor.files)) {
        if (name==='resources/default_app.asar' || entry.dir) continue;
        const shipped = zip.file(prefix+(name===exe?binary:name));
        assert(shipped,name);
        assert.equal(shipped.unixPermissions,entry.unixPermissions);
        if ([exe,'LICENSE','LICENSES.chromium.html'].includes(name)) {
          assert.equal(sha256(await shipped.async('nodebuffer')),sha256(await entry.async('nodebuffer')));
        }
      }
      assert(zip.file(prefix+binary).unixPermissions&0o100);
    }
    console.log('Verified contents, CRC and permissions:',name);
  }
}

async function hostTest(mock = false) {
  assert.equal(process.platform,'linux','The headless Electron test currently targets Linux.');
  const bin = process.env.QUNXING_ELECTRON || path.join(root,'.cache/electron/host/electron');
  const host = path.join(temp,'host'), home=path.join(temp,'profile');
  fs.mkdirSync(host);fs.mkdirSync(home);fs.mkdirSync(path.join(home,'.qunxing-codex'));
  const fixture = Buffer.from('<!doctype html><body class="desktop-buddy"><script>window.qunxingDesktop.onEvent(e=>document.body.dataset[e.type]=String(e.value))</script>');
  let source = fixture;
  if (!mock && process.argv.includes('--source')) {
    await Promise.all([require('../tools/painted.cjs').prepare(),require('../tools/cels.cjs').prepareBrowser()]);
    source = Buffer.from(require('../tools/companion.cjs').documentPage());
  } else if (!mock) source = fs.readFileSync(dist('site','companion.html'));
  const files = await assets(source);
  for (const [file,data] of Object.entries(files)) fs.writeFileSync(path.join(host,file),data);
  const runner = path.join(temp,'runner.cjs');
  fs.writeFileSync(runner,`'use strict';
    const { app, Menu } = require('electron');
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const wait = () => new Promise(ok => setTimeout(ok,75));
    const fixture = ${mock};
    // A real native popup needs a display server. Build its actual menu and
    // exercise the click handlers without attaching it to a desktop shell.
    let actions = [];
    const build = Menu.buildFromTemplate.bind(Menu);
    Menu.buildFromTemplate = items => {
      const menu = build(items);
      actions = items;
      menu.popup = options => options.callback();
      return menu;
    };
    require('./host/main.cjs');
    app.on('browser-window-created',(_event,win)=>{
      const web=win.webContents;
      let errors=[];
      web.on('console-message',event => { if(event.level==='error')errors.push(event.message) });
      web.once('did-finish-load', async () => {
        try {
          const execute = src=>web.executeJavaScript(src);
          assert.equal(web.getURL(),'qunxing://local/companion.html');
          const prefs=web.getLastWebPreferences();
          assert.equal(prefs.sandbox,true);
          assert.equal(prefs.contextIsolation,true);
          assert.equal(prefs.nodeIntegration,false);
          assert.equal(web.isDevToolsOpened(),false);
          assert.deepEqual((await execute('Object.keys(window.qunxingDesktop||{}).sort()')),['config','drag','hit','menu','onEvent','quit']);
          assert.deepEqual((await execute('window.qunxingDesktop.config')),{painted:false,shuffle:true});
          assert.equal(await execute('typeof require'),'undefined');
          assert.equal(await execute('typeof process'),'undefined');
          async function expect(src,want){
            let got;
            for(let i=0;i<60;i++){got=await execute(src);if(got===want)return;await wait()}
            throw Error(src+' expected '+want+' got '+got+' '+errors.join('; '));
          }
          const current="document.querySelector('#qx-buddy')?.dataset.action";
          const send = (type,value) => web.send('qx:event',{type,value});
          async function openMenu(){
            actions=[];
            await execute('window.qunxingDesktop.menu()');
            for(let i=0;i<15&&!actions.length;i++)await wait();
            assert(actions.length);
          }
          const choose=name=>actions.find(item=>item.label===name);
          const style=fixture?'document.body.dataset.art':"document.querySelector('#qx-buddy')?.dataset.art";
          const row=fixture?'document.body.dataset.painting':"document.querySelector('#qx-buddy')?.dataset.row";
          await expect(style,'false');
          await openMenu();
          const preference=()=>JSON.parse(fs.readFileSync(require('node:path').join(app.getPath('userData'),'qunxing-window.json'),'utf8'));
          const shuffle=fixture?'document.body.dataset.shuffle':"document.querySelector('#qx-buddy')?.dataset.shuffle";
          await expect(shuffle,'true');
          assert.equal(choose('随机动作').checked,true);
          choose('随机动作').click();await expect(shuffle,'false');
          assert.equal(preference().shuffle,false);
          await openMenu();assert.equal(choose('随机动作').checked,false);
          assert.equal(choose('互动音效').checked,false);
          if(!fixture)await execute("window.played=0;const start=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...a){start.apply(this,a);window.played++};void 0");
          choose('互动音效').click();await openMenu();
          assert.equal(choose('互动音效').checked,true);
          assert.equal(preference().sound,true);
          if(fixture)await expect('document.body.dataset.sound','true');
          else await expect('window.played',0);
          choose('回到屏幕中央').click();
          if(fixture)await expect('document.body.dataset.recall','true');
          else await expect('window.played',1);
          choose('互动音效').click();await openMenu();
          assert.equal(choose('互动音效').checked,false);
          assert.equal(preference().sound,false);
          const labels = choose('桌宠画风').submenu.map(item=>item.label);
          assert.deepEqual(labels,['精绘 54','原画 9']);
          assert(choose('桌宠画风').submenu[0].checked);
          if(!fixture)await expect("document.querySelector('#qx-canvas').dataset.figure?.startsWith('move-36-')",true);
          choose('桌宠画风').submenu[1].click();await expect(style,'true');
          await openMenu();
          assert(choose('桌宠画风').submenu[1].checked);
          if(!fixture){
            await expect(row,'0');
            await expect("document.querySelector('#qx-canvas').dataset.figure",'art-0');
            await expect("document.querySelector('#qx-canvas').toDataURL('image/png').length > 16000",true);
            const art=await execute("document.querySelector('#qx-canvas').toDataURL('image/png')");
            fs.writeFileSync(__dirname+'/native-painted.png',Buffer.from(art.split(',')[1],'base64'));
          }
          choose('桌宠画风').submenu[0].click();await expect(style,'false');
          await openMenu();
          assert(choose('桌宠画风').submenu[0].checked);
          if(!fixture){
            await expect(current,'36');
            await expect("document.querySelector('#qx-canvas').width>0",true);
            const drawn=await execute("(()=>{const c=document.querySelector('#qx-canvas'); const v=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let pixels=0;for(let i=3;i<v.length;i+=4)if(v[i])pixels++;return pixels/v.length*4})()");
            assert(drawn>.06 && drawn<.9,'Invalid transparent canvas '+drawn);
            await wait();
            // Ozone's headless compositor can return an empty OS screenshot.
            // Export the pet's actual transparent rendering surface directly.
            const shot=await execute("document.querySelector('#qx-canvas').toDataURL('image/png')");
            const png=Buffer.from(shot.split(',')[1],'base64');
            assert(png.length>4096);
            fs.writeFileSync(__dirname+'/native.png',png);
            send('edge','left');await expect(current,'49');
            send('edge','none');await expect(current,'36');
            send('walking',1);await expect(current,'37');
            send('walking',-1);await expect(current,'38');
            send('walking',0);await expect(current,'36');
            const moves = choose('播放动作').submenu.flatMap(group=>group.submenu);
            assert.equal(moves.length,54);
            choose('靠右探头').click();await expect(current,'49');
            choose('回到屏幕中央').click();await expect(current,'36');
            const sizes = choose('桌宠大小').submenu;
            // Ozone headless can expose a 0x0 viewport even with a nonzero
            // native window. Verify the dimensions given to the compositor.
            const resize = win.setBounds.bind(win);
            let box;
            win.setBounds = (next, ...args) => {box=next;return resize(next,...args)};
            for(const item of sizes){
              item.click();
              assert.equal(box.width,Number.parseInt(item.label)*2);
              assert.equal(box.height,Math.floor(Number.parseInt(item.label)*2.5));
            }
            sizes.find(item=>item.label==='100%').click();
            assert.equal(box.width,200);
            choose('暂停动作').click();
            for(const [index,item] of moves.entries()) {
              item.click();
              await expect(current,String(index));
              await expect("document.querySelector('#qx-canvas').dataset.figure?.startsWith('move-"+index+"-')",true);
              if([39,43,47].includes(index)){
                const url=await execute("document.querySelector('#qx-canvas').toDataURL('image/png')");
                fs.writeFileSync(__dirname+'/cel-'+index+'.png',Buffer.from(url.split(',')[1],'base64'));
              }
            }
            assert.equal(preference().pause,true);
            await openMenu();choose('继续动作').click();
            console.log('All 54 menu actions, 5 sizes, pause, side peek and recall OK');
          }
          choose('桌宠画风').submenu[1].click();await expect(style,'true');
          assert.equal(preference().painted,true);
          await openMenu();
          assert(choose('桌宠画风').submenu[1].checked);
          const illustrations=choose('播放动作').submenu;
          assert.equal(illustrations.length,9);
          assert.equal(illustrations[0].label,'星瞳托腮');
          assert.equal(illustrations[8].label,'寻找小虫');
          const rendered = new Set();
          for(const [index,item] of illustrations.entries()){
            item.click();
            await expect(row,String(index));
            if(!fixture){
              await expect("document.querySelector('#qx-canvas').dataset.figure",'art-'+index);
              const shot=await execute("document.querySelector('#qx-canvas').toDataURL('image/png')");
              const png=Buffer.from(shot.split(',')[1],'base64');
              assert(png.length>16000,'Empty illustration '+index);
              rendered.add(require('node:crypto').createHash('sha256').update(png).digest('hex'));
            }
          }
          if(!fixture)assert.equal(rendered.size,9);
          choose('桌宠画风').submenu[0].click();await expect(style,'false');
          assert.equal(preference().painted,false);
          await openMenu();
          assert.equal(choose('播放动作').submenu.length,6);
          assert.equal(preference().shuffle,false);
          choose('随机动作').click();await expect(shuffle,'true');
          assert.equal(preference().shuffle,true);
          console.log('9 illustration actions, style and automatic shuffle persistence OK');
          require('./host/pulse.cjs').emit('waiting');
          await expect(fixture?'document.body.dataset.state':current,fixture?'waiting':'42');
          require('./host/pulse.cjs').emit('done');
          await expect(fixture?'document.body.dataset.state':current,fixture?'done':'40');
          assert.equal(errors.length,0,errors.join('; '));
          console.log('Native Electron sandbox, app-only protocol, renderer and hook relay OK');
          app.once('before-quit',()=>console.log('Quit IPC OK'));
          // Let the executeJavaScript response return before IPC destroys its frame.
          await execute('setTimeout(()=>window.qunxingDesktop.quit(),50)');
        }catch(error){console.error(error);app.exit(1)}
      });
    });
  `);
  const result = spawnSync(bin,['--ozone-platform=headless','--disable-gpu','--disable-dev-shm-usage',
    '--user-data-dir='+path.join(home,'data'),runner],{
      cwd:temp,env:env(home,path.join(home,'codex')),encoding:'utf8',timeout:45000});
  if(result.error)throw result.error;
  if(result.status!==0)console.error(result.stderr);
  assert.equal(result.status,0);
  assert.match(result.stdout,/hook relay OK/);
  assert.match(result.stdout,/Quit IPC OK/);
  console.log(result.stdout.trim());
  if(!mock)console.log('Electron canvases:',path.join(temp,'native-painted.png'),path.join(temp,'native.png'));
}
async function run() {
  geometryTests(); packagingTests(); bridgeTests(); relayTests(); hooksTests();
  if (process.argv.includes('--codex')) await codexTests();
  if (process.argv.includes('--host')) await hostTest();
  if (process.argv.includes('--mock-host')) await hostTest(true);
  if (process.argv.includes('--archives')) await archiveTests();
}
run().catch(error=>{console.error(error);process.exitCode=1;});
