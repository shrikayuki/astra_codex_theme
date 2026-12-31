'use strict';
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const JSZip=require('jszip');
const assert=require('node:assert/strict');
const {go,compile,digest,architectures,ensureModules}=require('./windows-go.cjs');
const {nativeCodes}=require('../theme/exports.cjs');
const root=path.resolve(__dirname,'..');
const source=path.join(root,'wallpaper');
const cache=path.join(root,'.cache','v45','wallpaper');
const executable=cpu=>path.join(cache,cpu,'Qunxing.exe');
const archive=cpu=>path.join(root,'dist','Qunxing-Windows-'+cpu+'.zip');

async function stage(){
  fs.mkdirSync(cache,{recursive:true});
  const dir=fs.mkdtempSync(path.join(cache,'src-'));
  for(const f of fs.readdirSync(source)){
    if(f.endsWith('.go')||f==='go.mod'||f==='go.sum'||f==='moonrise.css')fs.copyFileSync(path.join(source,f),path.join(dir,f));
  }
  ensureModules(dir);
  await require('./winpet.cjs').stage(dir);
  await require('./orbit.cjs').stage(dir);
  const clips=path.join(dir,'assets/sound');
  fs.mkdirSync(clips,{recursive:true});
  for(const name of ['pat','bubble','purr','flutter','land','choose','stardust','welcome']){
    const file=name+'.wav';
    fs.copyFileSync(path.join(root,'sounds',file),path.join(clips,file));
  }
  await require('./winicon.cjs').stage(dir);
  const input=path.join(root,'artwork','moonrise.png');
  const [art,thumb]=await Promise.all([
    sharp(input).webp({quality:96,smartSubsample:true,effort:5}).toBuffer(),
    sharp(input).resize(800,450).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toBuffer()
  ]);
  fs.writeFileSync(path.join(dir,'moonrise.webp'),art);
  fs.writeFileSync(path.join(dir,'preview.jpg'),thumb);
  return dir;
}

async function build(cpus=Object.keys(architectures)){
  assert(cpus.length && cpus.every(cpu=>Object.hasOwn(architectures,cpu)));
  const dir=await stage();
  try{
    const license=fs.readFileSync(path.join(go(dir,['env','GOROOT']),'LICENSE'));
    const imageLicense=fs.readFileSync(path.join(go(dir,['list','-m','-f','{{.Dir}}','golang.org/x/image']),'LICENSE'));
    const readme=fs.readFileSync(path.join(source,'使用说明.txt'),'utf8');
    for(const cpu of new Set(cpus)){
      const arch=architectures[cpu];
      const file=executable(cpu);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      compile(dir,arch,file);
      const bytes=fs.readFileSync(file);
      for(const name of ['moonrise.webp','moonrise.css','preview.jpg'])assert(bytes.includes(fs.readFileSync(path.join(dir,name))),name);
      const z=new JSZip(),folder='Qunxing-Windows-'+cpu+'/';
      const text=s=>Buffer.from('\ufeff'+s.trim().replace(/\r?\n/g,'\r\n')+'\r\n');
      const entries={'Qunxing.exe':bytes,'使用说明.txt':text(readme),
        'Go-LICENSE.txt':Buffer.concat([license,Buffer.from('\n\ngolang.org/x/image\n'),imageLicense]),'星夜紫-可选配色.txt':text(nativeCodes.Windows.nebula)};
      for(const [name,data] of Object.entries(entries)){
        z.file(folder+name,data,{date:new Date('2026-01-01T00:00:00Z'),createFolders:false});
      }
      const zip=await z.generateAsync({type:'nodebuffer',platform:'DOS',compression:'DEFLATE',compressionOptions:{level:9}});
      fs.mkdirSync(path.dirname(archive(cpu)),{recursive:true});
      fs.writeFileSync(archive(cpu),zip);
      console.log(path.basename(archive(cpu)),zip.length,digest(zip));
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1});
module.exports={stage,source,cache,build,executable,archive};
