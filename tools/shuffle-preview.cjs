'use strict';
// Short transparent preview of a single companion. Play one complete loop
// per gesture for the README. The desktop player normally repeats the loop.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const {packs}=require('../pet/catalog.cjs');
const {pose}=require('../pet/moves.cjs');
const {raster}=require('./mochi.cjs');

async function preview(){
  const ids=[39,0,15,28,47,43,24,53,31,18];
  assert.equal(new Set(ids.map(n=>Math.floor(n/9))).size,packs.length);
  const width=288, height=312, frames=[],delay=[];
  sharp.concurrency(2);
  for(const id of ids){
    const p=Math.floor(id/9),r=id%9;
    const [title,period]=packs[p].actions[r];
    const steps=4*Math.round(period/400);
    for(let f=0;f<steps;f++){
      const image=await raster(pose(p,r,f/steps),width);
      frames.push(await image.ensureAlpha().raw().toBuffer());
      delay.push(Math.round(period*(f+1)/steps)-Math.round(period*f/steps));
    }
    console.log(title,period+'ms',steps+' frames');
  }
  const raw={width,height:height*frames.length,pageHeight:height,channels:4};
  const bytes=await sharp(Buffer.concat(frames),{raw}).webp({
    quality:87,effort:4,loop:0,delay,smartSubsample:true,alphaQuality:98
  }).toBuffer();
  const meta=await sharp(bytes,{animated:true}).metadata();
  assert.equal(meta.width,width);assert.equal(meta.pageHeight,height);
  assert.equal(meta.loop,0);assert(meta.hasAlpha);
  assert.equal(meta.delay.reduce((a,b)=>a+b,0),delay.reduce((a,b)=>a+b,0));
  fs.writeFileSync(path.join(__dirname,'../docs/showcase/shuffle.webp'),bytes);
  console.log(meta.pages+' pages, '+bytes.length+' bytes');
}
preview().catch(err=>{console.error(err);process.exitCode=1});
