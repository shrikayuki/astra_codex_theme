'use strict';
const assert = require('node:assert/strict');
const {EventEmitter} = require('node:events');
const path = require('node:path');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {createBackdrop} = require('../desktop/backdrop.cjs');
const {createWallpaper} = require('../desktop/wallpaper.cjs');
const {options}=require('../desktop/geometry.cjs');
const {themes}=require('../desktop/menu.cjs');
const {nativeCodes}=require('../theme/exports.cjs');
const file = path.resolve(__dirname,'fixtures','Qunxing-Backdrop.exe');
const children = [];
function start(executable,args,opts) {
  assert.equal(executable,file);
  assert.deepEqual(args,[]);
  assert.equal(opts.shell,false);
  assert.equal(opts.windowsHide,true);
  assert.deepEqual(opts.stdio,['pipe','ignore','ignore']);
  assert.equal(opts.cwd,path.dirname(file));
  assert(Object.keys(opts.env).every(k=>/^(systemroot|windir|tmp|temp)$/i.test(k)));
  const child = new EventEmitter();
  child.commands = [];
  child.stdin = Object.assign(new EventEmitter(), {
    write(data){assert(!this.ended);child.commands.push(data);},
    end(){this.ended=true;}
  });
  children.push(child);
  return child;
}
const spec={file,platform:'win32',start,exists:p=>p===file};
assert.equal(createBackdrop({...spec,platform:'linux'}),null);
assert.equal(createBackdrop({...spec,exists:()=>false}),null);
assert.equal(createBackdrop({...spec,file:'relative.exe'}),null);
assert.deepEqual(themes.map(t=>t.code),Object.values(nativeCodes.Windows));
assert.equal(options().backdrop,'off');
assert.equal(options({backdrop:'off'}).backdrop,'off');
assert.equal(options({backdrop:'x'}).backdrop,'off');
assert.equal(options({backdrop:'dark'}).backdrop,'off');
assert.equal(options({...options(),backdrop:'dark'}).backdrop,'dark');
const layer = createBackdrop(spec);
layer.set('off');
layer.set('dark\nquit');
assert.equal(children.length,0);
layer.set('dark');
let mode = 'dark';
const menu=()=>layer.menu(mode,m=>mode=m).submenu;
assert.deepEqual(menu().filter(i=>i.checked).map(i=>i.label),['标准']);
menu().find(i=>i.label==='鲜明').click();
assert.equal(mode,'bright');
assert.equal(children.length,1);
menu().find(i=>i.label==='淡雅').click();
assert.deepEqual(children[0].commands,['dark\n','bright\n','light\n']);
menu().find(i=>i.label==='关闭').click();
assert(children[0].stdin.ended);
menu().find(i=>i.label==='标准').click();
children[0].emit('exit');
assert.equal(children.length,2);
assert(!children[1].stdin.ended);
children[1].stdin.emit('error',new Error('test broken pipe'));
menu().find(i=>i.label==='重新加载立绘').click();
assert.deepEqual(children[2].commands,['dark\n']);
children[2].emit('error',new Error('test failed startup'));
layer.set('light');
layer.dispose();
layer.set('bright');
assert.equal(children.length,4);
assert(children.every(c=>c.stdin.ended));
console.log('Windows background helper: packaged path, theme codes, preferences, levels, errors, recovery and lifecycle OK');

function wallpaperTests(root) {
  const executable=path.join(root,'Qunxing.exe');
  const file=path.join(root,'Qunxing-Codex.exe');
  const directory=path.join(root,'resources','app');
  const checksum=path.join(directory,'wallpaper.sha256');
  fs.mkdirSync(directory,{recursive:true});
  const bytes=Buffer.from('launcher fixture');
  fs.writeFileSync(checksum,createHash('sha256').update(bytes).digest('hex')+'\n');
  const spawned=[];
  let fails=0,started=0;
  const original=createBackdrop(spec);
  original.set('bright');
  const portrait=children.at(-1);
  const config={
    executable,directory,platform:'win32',
    start(command,args,opts) {
      assert.equal(command,file);
      assert.deepEqual(args,[]);
      assert.deepEqual(opts,{cwd:root,shell:false,detached:true,stdio:'ignore'});
      const child=Object.assign(new EventEmitter(),{unref(){this.unreferenced=true;}});
      spawned.push(child);
      return child;
    },
    onLaunch(){original.set('off');started++;},
    onError(){fails++;}
  };
  for(const other of [{platform:'linux'},{directory:root},{executable:'Qunxing.exe'},
    {executable:path.join(root,'electron.exe')}])assert.equal(createWallpaper({...config,...other}),null);
  const launcher=createWallpaper(config);
  const click=()=>launcher.menu().click('C:\\untrusted.exe');
  assert.equal(launcher.menu().label,'用龙娘壁纸打开 Codex');
  click(); // incomplete extraction
  fs.writeFileSync(file,'outdated file');
  click(); // checksum mismatch
  assert.equal(fails,2);
  assert.equal(spawned.length,0);
  assert.equal(launcher.running(),false);
  fs.writeFileSync(file,bytes);
  click();click();
  assert.equal(spawned.length,1);
  assert(launcher.running() && !launcher.menu().enabled && spawned[0].unreferenced);
  spawned[0].emit('error',new Error('launch failed'));
  assert.equal(fails,3);
  assert(!portrait.stdin.ended);
  assert.equal(started,0);
  assert(launcher.menu().enabled);
  click();
  spawned[1].emit('spawn');
  assert(portrait.stdin.ended);
  assert.equal(started,1);
  spawned[0].emit('exit'); // a stale exit must not unlock another launch
  click();
  assert.equal(spawned.length,2);
  original.dispose();
  assert(launcher.running());
  spawned[1].emit('exit');
  assert(launcher.menu().enabled);
  createWallpaper({...config,start(){throw Error('synchronous failure');}}).menu().click();
  assert.equal(fails,4);
  console.log('Wallpaper: fixed path, mixed extraction, duplicate clicks, portrait handoff and independent lifetime OK');
}
const temp=path.resolve(__dirname,'../test-results/desktop');
fs.mkdirSync(temp,{recursive:true});
const dir=fs.mkdtempSync(path.join(temp,'原生壁纸 (测试) & 100% '));
try {wallpaperTests(dir);} finally {fs.rmSync(dir,{recursive:true,force:true});}
