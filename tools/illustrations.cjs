'use strict';
// Optional art-only download for people who just want the full-resolution PNGs.
const fs=require('node:fs');
const path=require('node:path');
const JSZip=require('jszip');
const {petArt,artIds}=require('../pet/painted.cjs');
async function build(){
 const root=path.resolve(__dirname,'..'),archive=new JSZip();
 const files=new Map();
 for(const [i,id] of artIds.entries()){
  const name='Qunxing/'+String(i+1).padStart(2,'0')+'-'+petArt.actions[i][0]+'.png';
  const bytes=fs.readFileSync(path.join(root,'artwork',id+'.png'));
  files.set(name,bytes);
  archive.file(name,bytes,{date:new Date('2026-01-01T00:00:00Z'),createFolders:false});
 }
 const zip=await archive.generateAsync({type:'nodebuffer',compression:'STORE',platform:'DOS'});
 const contents=await JSZip.loadAsync(zip,{checkCRC32:true});
 for(const [key,src] of files){
   if(!(await contents.file(key).async('nodebuffer')).equals(src))throw Error('Corrupt artwork '+key);
 }
 fs.mkdirSync(path.join(root,'dist'),{recursive:true});
 fs.writeFileSync(path.join(root,'dist','Qunxing-Illustrations.zip'),zip);
 console.log(files.size,'unmodified PNGs in Qunxing-Illustrations.zip');
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
module.exports={build};
