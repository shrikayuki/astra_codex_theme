'use strict';
// Original transparent portraits stay intact. A compact WebP per pose is
// embedded in each offline window. Codex gets a separate lossless atlas.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const {createHash}=require('node:crypto');
const {artIds,illustration,manifest}=require('../pet/painted.cjs');
const {tracks}=require('../pet/catalog.cjs');
const dir=path.resolve(__dirname,'../.cache/moe');
const art=id=>fs.readFileSync(path.join(__dirname,'../artwork',id+'.png'));
const hash=buf=>createHash('sha256').update(buf).digest('hex').slice(0,14);
const cached=(id,png)=>path.join(dir,'qx-'+id+'-540-'+hash(png)+'.webp');
async function prepare(){
 fs.mkdirSync(dir,{recursive:true});
 await Promise.all(artIds.map(async id=>{
   const png=art(id),key=cached(id,png);
   if(fs.existsSync(key))return;
   const info=await sharp(png).metadata();
   if(!info.hasAlpha||info.width*4!==info.height*3)throw Error(id+' must be a 3:4 transparent portrait');
   const bytes=await sharp(png).resize(540,720).webp({quality:94,effort:5,alphaQuality:100}).toBuffer();
   fs.writeFileSync(key,bytes);
 }));
}
function assets(){
 return artIds.map(id=>{
   const png=art(id),key=cached(id,png);
   if(fs.existsSync(key))return 'data:image/webp;base64,'+fs.readFileSync(key).toString('base64');
   return 'data:image/png;base64,'+png.toString('base64');
 });
}
const portraitCache=new Map();
async function paintedRaster(row,t,width=192){
 const id=artIds[row];
 if(!portraitCache.has(id))portraitCache.set(id,sharp(art(id)).resize(528,704).png().toBuffer());
 const png=await portraitCache.get(id);
 const tag='<image width="132" height="176" xlink:href="data:image/png;base64,'+png.toString('base64')+'"/>';
 const content=illustration(row,t,tag);
 const source=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="-672 -100 1344 1456" width="768" height="832" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
 return sharp(Buffer.from(source)).resize(width,width*13/12);
}
async function paintedSheet(){
 await prepare();
 const key=hash(Buffer.concat([fs.readFileSync(__filename),Buffer.from(JSON.stringify(sharp.versions)),...artIds.map(art),
   ...['draw','painted','catalog'].map(id=>fs.readFileSync(path.resolve(__dirname,'../pet',id+'.cjs')))]));
 const file=path.join(dir,'painted-'+key+'.webp');
 if(fs.existsSync(file))return fs.readFileSync(file);
 const tiles=[];
 for(let row=0;row<9;row++){
   const n=tracks[row].length-1;
   tiles.push(...await Promise.all(Array.from({length:n},async(_,col)=>{
     const input=await (await paintedRaster(row,col/n)).ensureAlpha().raw().toBuffer();
     return {input,left:col*192,top:row*208,raw:{width:192,height:208,channels:4}};
   })));
 }
 const sheet=await sharp({create:{width:1536,height:1872,channels:4,background:'#0000'}}).composite(tiles).webp({lossless:true,effort:5}).toBuffer();
 console.log(manifest.id,tiles.length,'frames,',sheet.length,'bytes');
 fs.writeFileSync(file,sheet);
 return sheet;
}
module.exports={prepare,assets,paintedRaster,paintedSheet};
if(require.main===module)paintedSheet().catch(e=>{console.error(e);process.exitCode=1});
