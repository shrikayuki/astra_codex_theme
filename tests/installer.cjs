'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const JSZip=require('jszip');
const {go,payload,digest,sha256,cache,prefix,output,arches}=require('../tools/installer.cjs');
const {colors,nativeCodes}=require('../theme/exports.cjs');

async function checkGuide(directory){
  const {chromium}=require('playwright');
  const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(fs.existsSync);
  const browser=await chromium.launch({executablePath,headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:800},locale:'zh-CN'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    // Fulfil both local assets in memory. No server or access to the profile.
    const url='http://127.0.0.1:44213/';
    await page.route('**/*',route=>{
      const href=route.request().url();
      if(href===url)return route.fulfill({path:path.join(directory,'切换配色.html')});
      if(href===url+'pets/qunxing-star/spritesheet.webp'){
        return route.fulfill({path:path.join(directory,'pets/qunxing-star/spritesheet.webp')});
      }
      errors.push('Unexpected request: '+href);
      return route.abort();
    });
    await page.addInitScript(()=>{
      // Never touch the host clipboard or launch a protocol handler.
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
        if(window.rejectCopy)throw Error('simulated clipboard refusal');
        window.copied=value;
      }}});
      document.addEventListener('click',e=>{
        const a=e.target.closest('a');
        if(a){e.preventDefault();window.requested=a.getAttribute('href')}
      },true);
    });
    await page.goto(url);
    assert.equal(await page.locator('button').count(),4);
    for(const [i,color] of colors.entries()){
      await page.locator('button').nth(i).click();
      assert.equal(await page.evaluate(()=>window.copied),nativeCodes.Windows[color.id]);
      assert.equal(await page.locator('textarea').inputValue(),nativeCodes.Windows[color.id]);
    }
    assert.equal(await page.locator('a').last().getAttribute('href'),'https://github.com/shrikayuki/astra_codex_theme/releases/tag/v'+require('../package.json').version);
    await page.locator('footer a').click();
    assert.equal(await page.evaluate(()=>window.requested),'codex://settings');
    await page.evaluate(()=>{window.rejectCopy=true});
    await page.locator('button').first().click();
    assert(await page.locator('textarea').isVisible());
    assert.match(await page.locator('#state').innerText(),/Ctrl\+C/);
    await page.locator('summary').click();
    for(const width of [1100,375]){
      await page.setViewportSize({width,height:800});
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
      await page.screenshot({path:path.join(directory,'preview-'+width+'.png'),fullPage:true});
    }
    assert.deepEqual(errors,[]);
    console.log('Offline guide: four Windows codes, fallback selection and settings link OK');
  }finally{await browser.close()}
}

function readWithCodex(directory){
  const profile=path.join(directory,'isolated-profile');
  const code=String.raw`
from cli import Screen, PETS
from pathlib import Path
from hashlib import sha256
import sys, tomllib
home=Path(sys.argv[1]).resolve()
config=home/'.codex'
screen=Screen(home,config)
try:
    screen.start()
    for pet in PETS+['qunxing-mix']:
        raw=(config/'pets'/pet/'spritesheet.webp').read_bytes()
        screen.pet(pet,sha256(raw).hexdigest())
finally:
    screen.cli.close(force=True)
assert tomllib.loads((config/'config.toml').read_text())['projects'][str(home)]['trust_level']=='untrusted'
`;
  execFileSync('python3',['-B','-c',code,profile],{cwd:__dirname,stdio:'inherit',
    env:{PATH:process.env.PATH,LANG:'C.UTF-8',HOME:profile,CODEX_HOME:path.join(profile,'.codex')},
    timeout:175000});
}

async function main(){
  const bytes=fs.readFileSync(output);
  const packageZip=await JSZip.loadAsync(bytes,{checkCRC32:true});
  const files=await payload(),hash=digest(files);
  const expected=[...Object.keys(files),'安装群星.cmd','恢复原状.cmd','安装说明.txt','切换配色.html',
    'wallpapers/astral.png','wallpapers/starlight.png','wallpapers/moonrise.png',
    'bin/Go-LICENSE.txt',...Object.values(arches).map(name=>'bin/'+name)];
  assert.deepEqual(Object.keys(packageZip.files).sort(),expected.map(n=>prefix+n).sort());
  fs.mkdirSync(cache,{recursive:true});
  const directory=fs.mkdtempSync(path.join(cache,'群星 安装 (测试) & 100%! 🐉-'));
  // Windows ZIP tools depend on bit 11 to decode Chinese file names.
  let offset=0,entries=0;
  while(bytes.readUInt32LE(offset)===0x04034b50){
    const length=bytes.readUInt16LE(offset+26);
    const name=bytes.toString('utf8',offset+30,offset+30+length);
    if(/[^\x00-\x7f]/.test(name))assert(bytes.readUInt16LE(offset+6)&0x800,name);
    assert(!name.includes('..')&&!name.includes('\\')&&!name.includes('\ufffd'));
    assert(name.length<96,name);
    offset+=30+length+bytes.readUInt16LE(offset+28)+bytes.readUInt32LE(offset+18);
    entries++;
  }
  assert.equal(entries,expected.length);
  for(const key of expected){
    const entry=packageZip.file(prefix+key);
    assert.equal(entry.unsafeOriginalName,prefix+key);
    const data=await entry.async('nodebuffer');
    if(files[key])assert(data.equals(files[key]),key);
    if(key.startsWith('wallpapers/'))assert(data.equals(fs.readFileSync(path.join(__dirname,'../artwork',path.basename(key)))));
    const dest=path.join(directory,key);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,data,{flag:'wx'});
  }
  for(const [arch,name] of Object.entries(arches)){
    const bytes=fs.readFileSync(path.join(directory,'bin',name));
    const offset=bytes.readUInt32LE(0x3c);
    assert.equal(bytes.toString('ascii',0,2),'MZ');
    assert.equal(bytes.readUInt32LE(offset),0x4550);
    assert.equal(bytes.readUInt16LE(offset+4),arch==='amd64'?0x8664:0xaa64);
    assert.equal(bytes.readUInt16LE(offset+24+68),2,'Windows GUI');
    assert(bytes.includes(Buffer.from(hash)));
    for(const proc of ['MessageBoxW','GetSystemDirectoryW','SetClipboardData','ShellExecuteW','CreateMutexW']){
      assert(bytes.includes(Buffer.from(proc)),proc);
    }
    const meta=go(['version','-m',path.join(directory,'bin',name)]);
    for(const setting of ['GOOS=windows','GOARCH='+arch,'CGO_ENABLED=0'])assert(meta.includes(setting),setting);
  }
  for(const [filename,action] of [['安装群星.cmd','install'],['恢复原状.cmd','restore']]){
    const script=fs.readFileSync(path.join(directory,filename),'ascii');
    assert(script.includes('"%~dp0bin\\%petapp%" '+action+'\r\n'));
    assert(!/(powershell|curl|reg.exe|http|runas|__ACTION__)/i.test(script));
  }
  console.log('Release CRC, exact assets, embedded hash, launchers and both Windows architectures OK',sha256(bytes));
  console.log(go(['test','-trimpath','-count=1','-p','2','-v','.'],{
    QUNXING_TEST_PAYLOAD:directory,QUNXING_TEST_HASH:hash
  }));
  if(process.argv.includes('--guide'))await checkGuide(directory);
  if(process.argv.includes('--codex'))readWithCodex(directory);
  console.log('Installer QA profile:',directory);
}

main().catch(error=>{console.error(error);process.exitCode=1});
