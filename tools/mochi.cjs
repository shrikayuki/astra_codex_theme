'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const sharp=require('sharp');
const {lights}=require('../pet/model.cjs');
const {W,H,pathFor,files}=require('./cels.cjs');
const {pose,cell}=require('../pet/moves.cjs');
const {tracks,manifests}=require('../pet/catalog.cjs');
const cache=path.resolve(__dirname,'../.cache/moe');
// Reuse decoded, correctly scaled cels for the poster, native rows and video.
// Limit the cache to the active poses rather than holding all 216 in memory.
const scaled=new Map();
function tile(id,frame,width){
 const key=[id,frame,width].join('-');
 if(!scaled.has(key)){
   const source=sharp(pathFor(id)).extract({left:(frame%2)*W,top:(frame>>1)*H,width:W,height:H});
   scaled.set(key,source.resize(width).ensureAlpha().raw().toBuffer({resolveWithObject:true}));
   if(scaled.size>36)scaled.delete(scaled.keys().next().value);
 }
 return scaled.get(key);
}
async function raster(v,width=192,opts={}){
 if(!Number.isInteger(width)||width%12||width<=0)throw Error('Width must be a multiple of twelve');
 const height=width*13/12,scale=width/192;
 const {data:input,info:raw}=await tile(v.id,v.frame,Math.round(v.w*scale));
 const effects=lights(v);
 if(/undefined|NaN|Infinity/.test(effects))throw Error('Invalid geometry');
 const foreground=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 208" width="${width}" height="${height}" stroke-linecap="round" stroke-linejoin="round">${effects}</svg>`);
 return sharp({create:{width,height,channels:4,background:opts.background||'#0000'}})
  .composite([{input,raw,left:Math.round(v.x*scale),top:Math.round(v.y*scale)},{input:foreground}]);
}
let digest;
function fingerprint(){
 if(digest)return digest;
 const hash=createHash('sha256').update(fs.readFileSync(__filename)).update(JSON.stringify(sharp.versions));
 for(const file of files())hash.update(fs.readFileSync(file));
 hash.update(JSON.stringify({W,H}));
 for(const file of ['model','moves','catalog','draw']){
  hash.update(fs.readFileSync(path.resolve(__dirname,'../pet',file+'.cjs')));
 }
 digest=hash.digest('hex').slice(0,18);
 return digest;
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
module.exports={raster,renderSheet,renderPacks,fingerprint};
