'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const JSZip=require('jszip');
const {stage,executable,archive}=require('../tools/wallpaper.cjs');
const {go,architectures,compile}=require('../tools/windows-go.cjs');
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
      const prefix='Qunxing-Windows-'+cpu+'/';
      assert.equal(Object.keys(z.files).length,4);
      assert((await z.file(prefix+'Qunxing.exe').async('nodebuffer')).equals(bytes));
      assert.equal((await z.file(prefix+'星夜紫-可选配色.txt').async('text')).trim(),nativeCodes.Windows.nebula);
      const manual=await z.file(prefix+'使用说明.txt').async('text');
      for(const term of ['星轨启航','单击画面','启动画面','重播','齿轮','收起','开启自动陪伴','原来的','仅本次','关闭自动陪伴','托盘','54','内嵌','星轨界面','互动音效','轻柔','静音','固定完整星轨','登录预开并打开 Codex','只建桌面入口并打开','Codex · 群星','取消固定内嵌']) assert(manual.includes(term),term);
      assert(bytes.includes(fs.readFileSync(path.join(dir,'launch.jpg'))),'missing startup art');
      const catalog=JSON.parse(fs.readFileSync(path.join(dir,'assets/pet/index.json'),'utf8'));
      assert.equal(catalog.length,63);
      const effects=fs.readdirSync(path.join(dir,'assets/sound'));
      assert.equal(effects.length,8);
      for(const file of effects){
        const cue=fs.readFileSync(path.join(dir,'assets/sound',file));
        assert(cue.length<50000 && bytes.includes(cue),'missing or oversized effect '+file);
      }
      for(let i=0;i<63;i++)assert(bytes.includes(fs.readFileSync(path.join(dir,'assets/pet/'+i+'.webp'))));
      for(const api of ['UpdateLayeredWindow','GetForegroundWindow','GetPackageFamilyName','SHGetFolderPathW','CoCreateInstance','PlaySoundW','FindWindowExW','ShowWindowAsync'])assert(bytes.includes(Buffer.from(api)),api);
      assert((await z.file(prefix+'Go-LICENSE.txt').async('text')).includes('golang.org/x/image'));
      assert(fs.statSync(archive(cpu)).size<25*1024*1024);
      assert(!Object.keys(z.files).some(k=>k.endsWith('.exe')&&k!==prefix+'Qunxing.exe'));
      assert(z.file(prefix+'Go-LICENSE.txt'));
      const pos=bytes.readUInt32LE(60);
      assert.equal(bytes.readUInt16LE(pos+4),cpu==='x64'?0x8664:0xaa64);
      assert.equal(bytes.readUInt16LE(pos+24+68),2);
      // Resolve the linked PE resources, including architecture-specific RVAs.
      const sections=pos+24+bytes.readUInt16LE(pos+20),rva=bytes.readUInt32LE(pos+24+128);
      const section=Array.from({length:bytes.readUInt16LE(pos+6)},(_,i)=>sections+i*40)
        .find(p=>bytes.toString('ascii',p,p+5)==='.rsrc');
      assert(section && bytes.readUInt32LE(section+12)===rva);
      const r=bytes.subarray(bytes.readUInt32LE(section+20)),child=(at,i)=>r.readUInt32LE(at+20+8*i)&0x7fffffff;
      const resource=(type,i)=>r.readUInt32LE(child(child(child(0,type),i),0))-rva;
      const group=resource(1,0);
      assert.equal(r.readUInt16LE(group+4),4);
      [16,32,48,256].forEach((n,i)=>{
        const png=resource(0,i);
        assert.equal(r.readUInt16LE(group+18+14*i),i+1);
        assert.equal(r.readUInt32BE(png),0x89504e47);
        assert.equal(r.readUInt32BE(png+16),n);
      });
      console.log(cpu,'Windows GUI build, architecture, assets and archive OK');
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
run().catch(error=>{console.error(error);process.exitCode=1});
