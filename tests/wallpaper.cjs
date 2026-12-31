'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const JSZip=require('jszip');
const {stage,executable,archive}=require('../tools/wallpaper.cjs');
const {go,architectures,compile}=require('../tools/backdrop.cjs');
const {nativeCodes}=require('../theme/exports.cjs');

async function run(){
  const dir=await stage();
  const opts=process.argv.includes('--electron')?{
    QX_FIXTURE_ENGINE:path.resolve(process.env.QUNXING_ELECTRON||'.cache/electron/host/electron'),
    QX_FIXTURE_SCRIPT:path.resolve(__dirname,'wallpaper-electron.cjs')
  }:{};
  try{
    console.log(go(dir,['test','-count=1','-trimpath','-timeout=75s','-p','2','-v','.'],opts));
    if(process.argv.includes('--fixture-only'))return;
    for(const [cpu,arch] of Object.entries(architectures)){
      const env={GOOS:'windows',GOARCH:arch};
      go(dir,['vet','-p','2','.'],env);
      go(dir,['test','-c','-trimpath','-o',path.join(dir,cpu+'-test.exe'),'.'],env);
      const bin=executable(cpu);
      const dest=path.join(dir,'reproduced-'+cpu+'.exe');
      compile(dir,arch,dest);
      const bytes=fs.readFileSync(bin);
      assert(bytes.equals(fs.readFileSync(dest)),'Different '+cpu+' build');
      const z=await JSZip.loadAsync(fs.readFileSync(archive(cpu)),{checkCRC32:true});
      const prefix='Qunxing-Wallpaper-'+cpu+'/';
      assert.equal(Object.keys(z.files).length,4);
      assert((await z.file(prefix+'Qunxing-Codex.exe').async('nodebuffer')).equals(bytes));
      assert.equal((await z.file(prefix+'星夜紫-可选配色.txt').async('text')).trim(),nativeCodes.Windows.nebula);
      assert((await z.file(prefix+'使用说明.txt').async('text')).includes('强行结束'));
      assert(z.file(prefix+'Go-LICENSE.txt'));
      const pos=bytes.readUInt32LE(60);
      assert.equal(bytes.readUInt16LE(pos+4),cpu==='x64'?0x8664:0xaa64);
      assert.equal(bytes.readUInt16LE(pos+24+68),2);
      console.log(cpu,'Windows GUI build, architecture, assets and archive OK');
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
run().catch(error=>{console.error(error);process.exitCode=1});
