'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const sharp=require('sharp');
const {svg}=require('../pet/model.cjs');
const {pose,cell}=require('../pet/moves.cjs');
const {tracks,manifests}=require('../pet/catalog.cjs');
const cache=path.resolve(__dirname,'../.cache/moe');
async function raster(v,width=192,opts={}){
  const w=Math.max(768,width*2),h=w*13/12;
  if(!Number.isInteger(h)||width%12)throw Error('Width must be a multiple of twelve');
  const source=svg(v,w,opts.background);
  if(/undefined|NaN|Infinity/.test(source))throw Error('Invalid geometry');
  return sharp(Buffer.from(source)).ensureAlpha().resize(width,width*13/12);
}
function fingerprint(){
 const hash=createHash('sha256').update(fs.readFileSync(__filename)).update(JSON.stringify(sharp.versions));
 for(const file of ['model','body','props','captain','portrait','costume','choreo','orbit','moves','catalog','draw']){
  hash.update(fs.readFileSync(path.resolve(__dirname,'../pet',file+'.cjs')));
 }
 return hash.digest('hex').slice(0,18);
}
async function renderSheet(pack){
 const key=path.join(cache,manifests[pack].id+'-'+fingerprint()+'.webp');
 if(fs.existsSync(key))return fs.readFileSync(key);
 const tiles=[];
 for(let row=0;row<tracks.length;row++){
  const frames=await Promise.all(tracks[row].slice(1).map(async(_,col)=>{
    const vector=cell(pack,row,col);
    const input=await (await raster(vector)).raw().toBuffer();
    return {input,raw:{width:192,height:208,channels:4},left:col*192,top:row*208};
  }));
  tiles.push(...frames);
 }
 const sheet=await sharp({create:{width:1536,height:1872,channels:4,background:'#00000000'}})
   .composite(tiles).webp({lossless:true,effort:5}).toBuffer();
 fs.mkdirSync(cache,{recursive:true});
 fs.writeFileSync(key,sheet);
 console.log(manifests[pack].id,tiles.length,'frames,',sheet.length,'bytes');
 return sheet;
}
async function renderPacks(){
 const files={};
 for(const [i,m] of manifests.entries()){
   const folder='pet/'+m.id+'/';
   files[folder+'pet.json']=JSON.stringify(m,null,2)+'\n';
   files[folder+m.spritesheetPath]=await renderSheet(i);
 }
 return files;
}
if(require.main===module){
 renderPacks().then(async files=>{
  for(const key of Object.keys(files))if(key.endsWith('.webp'))
   fs.writeFileSync(path.join(cache,key.split('/')[1]+'.webp'),files[key]);
  for(const p of [0,1,2]){
   await (await raster(pose(p,0,[0,.348,.046][p]),576)).png().toFile(path.join(cache,p+'-preview.png'));
  }
 }).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={raster,renderSheet,renderPacks};
