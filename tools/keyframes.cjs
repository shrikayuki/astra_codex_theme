'use strict';
// Optional download: preserve the original transparent 2×2 sheets byte-for-byte.
// The ordinary build only needs the registered artwork/moves/*.webp files.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const JSZip=require('jszip'),sharp=require('sharp');
const {packs}=require('../pet/catalog.cjs');
const key=(pack,row)=>String(9*pack+row).padStart(2,'0');
const sheet=(pack,row)=>key(pack,row)+'-'+packs[pack].actions[row][0]+'.png';
const zipName=(pack,row)=>'Qunxing/'+packs[pack].name+'/'+sheet(pack,row);
const root=path.join(__dirname,'..');
async function build(source){
 const zip=new JSZip(),entries=new Map();
 for(const [i,p] of packs.entries())for(const [j] of p.actions.entries()){
   const raw=path.join(source,key(i,j)+'.png');
   const bytes=fs.readFileSync(fs.existsSync(raw)?raw:path.join(source,zipName(i,j)));
   const info=await sharp(bytes).metadata();
   assert(info.hasAlpha&&info.format==='png'&&info.width>=1000&&info.height>=1000,'Invalid master sheet '+key(i,j));
   entries.set(zipName(i,j),bytes);
   zip.file(zipName(i,j),bytes,{createFolders:false,date:new Date('2026-01-01T00:00:00Z')});
 }
 const out=await zip.generateAsync({type:'nodebuffer',compression:'STORE',platform:'DOS'});
 const check=await JSZip.loadAsync(out,{checkCRC32:true});
 assert.equal(Object.keys(check.files).length,54);
 for(const [file,src] of entries)assert((await check.file(file).async('nodebuffer')).equals(src),file);
 const target=path.join(root,'dist','Qunxing-Keyframes.zip');
 fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,out);
 console.log(entries.size,'original transparent PNG sheets,',out.length,'bytes');
}
if(require.main===module){
 const source=process.argv[2]||path.join(root,'.cache/v4/raw');
 build(source).catch(e=>{console.error(e);process.exitCode=1});
}
module.exports={build,zipName};
