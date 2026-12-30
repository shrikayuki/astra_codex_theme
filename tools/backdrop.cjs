'use strict';
// Cross-compile on any host using an existing Go toolchain and the standard
// library only. No downloads, registry edits, native execution or installation.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const cache=path.join(root,'.cache','v41','backdrop');
const source=path.join(root,'backdrop');
const architectures={x64:'amd64',arm64:'arm64'};
const executable=cpu=>path.join(cache,cpu,'Qunxing-Backdrop.exe');
const digest=data=>createHash('sha256').update(data).digest('hex');

function go(cwd,args,extra={}){
  const local=path.join(root,'.cache','installer','go','bin',process.platform==='win32'?'go.exe':'go');
  const bin=process.env.QUNXING_GO||(fs.existsSync(local)?local:'go');
  const home=path.join(cache,'home');
  fs.mkdirSync(home,{recursive:true});
  return execFileSync(bin,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit'],env:{
    ...process.env,HOME:home,USERPROFILE:home,GOENV:'off',GOFLAGS:'',GOWORK:'off',GOTOOLCHAIN:'local',
    GOPROXY:'off',CGO_ENABLED:'0',GOCACHE:path.join(cache,'build-cache'),GOPATH:path.join(cache,'gopath'),...extra
  }}).trim();
}

async function artwork(){
  const override=process.env.QUNXING_BACKDROP_PNG;
  const input=path.resolve(root,override||'artwork/astral.png');
  assert(input&&fs.existsSync(input),'A transparent portrait PNG is required');
  const image=sharp(input,{limitInputPixels:4096*4096});
  const meta=await image.metadata();
  assert(meta.format==='png'&&meta.hasAlpha,'Portrait must be a transparent PNG');
  const png=await image.resize({width:840,height:1120,fit:'inside',withoutEnlargement:true})
    .toColourspace('srgb').ensureAlpha().png({compressionLevel:9,palette:false,adaptiveFiltering:true}).toBuffer();
  const result=await sharp(png).metadata();
  const alpha=(await sharp(png).stats()).channels[3];
  assert(result.width>=64&&result.height>=64&&result.width<=840&&result.height<=1120);
  assert(result.channels===4&&result.depth==='uchar'&&alpha.min===0&&alpha.max>0);
  return {input,png,width:result.width,height:result.height};
}

// Keep the source tree free of duplicate generated images.
function stage(png){
  fs.mkdirSync(cache,{recursive:true});
  const cwd=fs.mkdtempSync(path.join(cache,'compile-'));
  for(const file of fs.readdirSync(source)){
    if(file==='go.mod'||file.endsWith('.go'))fs.copyFileSync(path.join(source,file),path.join(cwd,file));
  }
  fs.writeFileSync(path.join(cwd,'portrait.png'),png);
  return cwd;
}

function compile(cwd,arch,target){
  go(cwd,['build','-p','2','-trimpath','-buildvcs=false','-mod=readonly','-ldflags',
    '-s -w -H=windowsgui -buildid=','-o',target,'.'],{GOOS:'windows',GOARCH:arch});
}

async function build(){
  const {input,png,width,height}=await artwork();
  const cwd=stage(png);
  try{
    console.log('Portrait:',path.relative(root,input),width+'×'+height,digest(png));
    console.log(go(cwd,['version']));
    for(const [cpu,arch] of Object.entries(architectures)){
      const target=executable(cpu);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      compile(cwd,arch,target);
      const data=fs.readFileSync(target);
      assert(data.includes(png),'Embedded PNG mismatch');
      console.log(path.relative(root,target),data.length,digest(data));
    }
  }finally{
    fs.rmSync(cwd,{recursive:true,force:true});
  }
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1});
module.exports={build,artwork,cache,source,digest,executable,architectures,stage,compile,go};
