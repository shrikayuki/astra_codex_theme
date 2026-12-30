'use strict';
const {rig}=require('../pet/model.cjs');
const {raster}=require('../tools/mochi.cjs');
const {pose}=require('../pet/moves.cjs');
const {tracks,packs}=require('../pet/catalog.cjs');
const {petArt,illustration}=require('../pet/painted.cjs');
const sharp=require('sharp');
const assert=require('node:assert/strict');

// Sample the continuous preview and every time a native or remixed row can use.
// Native sizes alone miss the very top of a jump and the edge of a wing sweep.
const sample=new Set();
for(const n of [24,...tracks.map(t=>t.length-1)]){
 for(let i=0;i<n;i++)sample.add(i/n);
}
async function check(code,name,t,v){
 assert(!/NaN|undefined|Infinity/.test(code),name+' invalid geometry');
 const pixels=v?await (await raster(v)).raw().toBuffer():null;
 const alpha=await (pixels?sharp(pixels,{raw:{width:192,height:208,channels:4}}):sharp(Buffer.from(code))).ensureAlpha().extractChannel('alpha').raw().toBuffer();
 let count=0,margin=192;
 for(let i=0;i<alpha.length;i++){
   if(alpha[i]<=8)continue;
   const x=i%192,y=Math.floor(i/192);
   count++;margin=Math.min(margin,x,y,191-x,207-y);
 }
 assert(count>8000&&count<33000,`${name} ${t} · pixel count ${count}`);
 assert(margin>=5,`${name} ${t} · cell margin ${margin}`);
 return margin;
}
async function run(){
 let m=208,total=0;
 for(const [k,pack] of [...packs,petArt].entries())for(const [row,[name]] of pack.actions.entries()){
   const codes=Array.from(sample,t=>{
     if(k<packs.length)return rig(pose(k,row,t));
     // Conservative bounds for every 3:4 source, including an opaque border.
     return '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="208" viewBox="-672 -100 1344 1456">'+
        illustration(row,t,'<rect width="132" height="176"/>')+'</svg>';
   });
   assert.equal(new Set(codes).size,codes.length,name+' has duplicate samples');
   const values=await Promise.all(Array.from(sample,(t,j)=>check(codes[j],name,t,k<packs.length?pose(k,row,t):null)));
   total+=codes.length;m=Math.min(m,...values);
 }
 console.log(total,'poses including every remix sampling rate, min margin',m,'px');
}
run().catch(e=>{console.error(e);process.exitCode=1});
