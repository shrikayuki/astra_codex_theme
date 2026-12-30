'use strict';
// Requires a local Go 1.25+ compiler. Does not download a toolchain, install
// packages, read a Codex profile or execute either Windows binary.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const JSZip=require('jszip');
const sharp=require('sharp');
const {colors,nativeCodes}=require('../theme/exports.cjs');
const {packs}=require('../pet/catalog.cjs');
const {petArt}=require('../pet/painted.cjs');

const root=path.resolve(__dirname,'..'),src=path.join(root,'installer');
const cache=path.join(root,'.cache/installer');
const dist=path.join(root,'dist'),site=path.join(dist,'site');
const prefix='Qunxing-Codex-Install/';
const output=path.join(dist,'Qunxing-Codex-Install.zip');
const sha256=data=>createHash('sha256').update(data).digest('hex');
const read=name=>fs.readFileSync(path.join(src,name),'utf8');
const text=s=>Buffer.from(s.replace(/\r?\n/g,'\r\n'));
const arches={'amd64':'Qunxing.exe','arm64':'Qunxing-arm64.exe'};
const digest=files=>sha256(Object.keys(files).sort().map(name=>name+'\t'+sha256(files[name])+'\n').join(''));

function go(args,env={}){
  const local=path.join(cache,'go/bin',process.platform==='win32'?'go.exe':'go');
  const bin=process.env.QUNXING_GO||(fs.existsSync(local)?local:'go');
  const profile=path.join(cache,'home');
  fs.mkdirSync(profile,{recursive:true});
  return execFileSync(bin,args,{
    cwd:src,encoding:'utf8',stdio:['ignore','pipe','inherit'],
    env:{...process.env, HOME:profile,USERPROFILE:profile,GOCACHE:path.join(cache,'build-cache'),
      GOPATH:path.join(cache,'gopath'),GOENV:'off',GOWORK:'off',GOTOOLCHAIN:'local',
      CGO_ENABLED:'0',GOFLAGS:'',GOPROXY:'off',...env}
  }).trim();
}

async function payload(){
  const files={};
  for(const [name,base,ids] of [
    ['Qunxing-Moe.zip','Qunxing/pet/',[...packs,petArt].map(p=>p.id)],
    ['Qunxing-Mix.zip','',['qunxing-mix']]
  ]){
    const z=await JSZip.loadAsync(fs.readFileSync(path.join(site,name)),{checkCRC32:true});
    for(const id of ids){
      assert.match(id,/^qunxing-[a-z]+$/);
      const load=k=>z.file(base+id+'/'+k).async('nodebuffer');
      const manifest=await load('pet.json'),data=await load('spritesheet.webp');
      const meta=JSON.parse(manifest.toString());
      assert.equal(meta.id,id);
      assert.equal(meta.spritesheetPath,'spritesheet.webp');
      const image=await sharp(data).metadata();
      assert.equal(image.format,'webp');
      assert.equal(image.width,1536);assert.equal(image.height,1872);assert(image.hasAlpha);
      assert(data.length>0 && data.length<=20*1024*1024);
      files['pets/'+id+'/pet.json']=manifest;
      files['pets/'+id+'/spritesheet.webp']=data;
    }
  }
  for(const t of colors){
    const key='qunxing-'+t.id+'.txt';
    const code=fs.readFileSync(path.join(site,'theme/Windows',key));
    assert.equal(code.toString(),nativeCodes.Windows[t.id]);
    files['theme/'+key]=code;
  }
  assert.equal(Object.keys(files).length,20);
  return files;
}

async function build(){
  const assets=await payload(),hash=digest(assets);
  const version=go(['version']);
  assert.match(version,/^go version go1\.(?:2[5-9]|[3-9]\d)/,'Install Go 1.25+ or set QUNXING_GO');
  const goRoot=go(['env','GOROOT']);
  const files={...assets};
  for(const id of ['moonrise','astral','starlight'])files['wallpapers/'+id+'.png']=fs.readFileSync(path.join(root,'artwork',id+'.png'));
  for(const [arch,name] of Object.entries(arches)){
    const target=path.join(cache,name);
    go(['build','-p','2','-trimpath','-buildvcs=false','-mod=readonly','-ldflags',
      '-s -w -H=windowsgui -buildid= -X main.releaseHash='+hash,'-o',target,'.'],
      {GOOS:'windows',GOARCH:arch});
    const exe=fs.readFileSync(target);
    assert(exe.includes(Buffer.from(hash)));
    files['bin/'+name]=exe;
  }
  for(const [file,action] of [['安装群星.cmd','install'],['恢复原状.cmd','restore']]){
    files[file]=text(read('launcher.cmd').replace('__ACTION__',action));
  }
  files['安装说明.txt']=text('\ufeff'+read('安装说明.txt'));
  files['bin/Go-LICENSE.txt']=fs.readFileSync(path.join(goRoot,'LICENSE'));
  const themes=colors.map(t=>({...t,code:nativeCodes.Windows[t.id]}));
  files['切换配色.html']=Buffer.from(read('guide.html').replace('__RELEASE__','https://github.com/shrikayuki/astra_codex_theme/releases/tag/v'+require('../package.json').version).replace('__THEMES__',JSON.stringify(themes).replaceAll('<','\\u003c')));
  const zip=new JSZip();
  for(const [name,bytes] of Object.entries(files)){
    zip.file(prefix+name,bytes,{date:new Date('2026-01-01T00:00:00Z'),createFolders:false,
      compression:name.endsWith('.webp')?'STORE':'DEFLATE',compressionOptions:{level:8}});
  }
  const bytes=await zip.generateAsync({type:'nodebuffer',platform:'DOS'});
  fs.writeFileSync(output,bytes);
  console.log('Qunxing-Codex-Install.zip',bytes.length,'bytes',sha256(bytes));
  return output;
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1});
module.exports={build,go,payload,digest,sha256,cache,prefix,output,arches};
