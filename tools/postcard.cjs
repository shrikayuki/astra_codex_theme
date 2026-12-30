'use strict';
// npm run demo:postcard • a compact three-gesture GIF plus a transparent
// full-resolution head-pat loop. Both return to frame zero after 3.3 seconds.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {card,stage,render,out}=require('./reel.cjs');
const {pose}=require('../pet/moves.cjs');
const {raster}=require('./mochi.cjs');

async function save(name,frames,delay,raw,opaque){
  const pages=frames.length;
  const input=sharp(Buffer.concat(frames),{raw:{...raw,height:raw.height*pages,pageHeight:raw.height}});
  const dest=out(name);
  const encoded=opaque?
    input.gif({delay,loop:0,dither:.10,effort:5,keepDuplicateFrames:true,interFrameMaxError:3}):
    input.webp({quality:91,loop:0,delay,alphaQuality:100,smartSubsample:true,effort:4});
  const bytes=await encoded.toBuffer();
  const meta=await sharp(bytes,{animated:true}).metadata();
  const duration=meta.delay.reduce((sum,n)=>sum+n,0);
  if(meta.pages!==pages||meta.loop!==0||meta.width!==raw.width||meta.pageHeight!==raw.height
      ||(!opaque&&!meta.hasAlpha)||duration!==3300)throw Error('Bad animation '+name);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,bytes);
  console.log(name,pages,'frames',meta.width+'×'+meta.pageHeight,duration+'ms',bytes.length,'bytes');
}
async function quick(){
  const plate=await stage(card),frames=[],delay=[];
  for(let n=0;n<card.frames;n++){
    frames.push(await render(plate,n));
    // GIF delays are measured in centiseconds. Alternation averages 75 ms.
    delay.push(n%2===0?70:80);
  }
  await save('Qunxing-Quick.gif',frames,delay,plate.raw,true);
}
async function headpat(){
  const frames=[],delay=[];
  for(let n=0;n<60;n++){
    const image=await raster(pose(0,0,n/60),480);
    frames.push(await image.ensureAlpha().raw().toBuffer());delay.push(55);
  }
  await save('Qunxing-Headpat.webp',frames,delay,{width:480,height:520,channels:4},false);
}
async function run(){
  sharp.concurrency(1);
  sharp.cache({memory:48,items:64,files:0});
  await quick();await headpat();
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1});
