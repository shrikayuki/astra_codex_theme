'use strict';
// Reuse the Go build cache across editions. Only the locked WebP module is
// fetched on a fresh build. Keep the compiler and the actual build offline.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');

const root=path.resolve(__dirname,'..');
const cache=path.join(root,'.cache','v41','backdrop');

const architectures={x64:'amd64',arm64:'arm64'};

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


function ensureModules(cwd){
  const args=['mod','download','golang.org/x/image'];
  try{go(cwd,['list','-mod=readonly','-f','{{.Dir}}','golang.org/x/image/webp'])}
  catch{go(cwd,args,{GOPROXY:'https://proxy.golang.org'})}
  go(cwd,['mod','verify']);
}
function compile(cwd,arch,target){
  go(cwd,['build','-p','2','-trimpath','-buildvcs=false','-mod=readonly','-ldflags',
    '-s -w -H=windowsgui -buildid=','-o',target,'.'],{GOOS:'windows',GOARCH:arch});
}
module.exports={go,ensureModules,digest,compile,architectures};
