'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const sharp=require('sharp');
const {files,W,H}=require('../tools/cels.cjs');
const {pose,cell}=require('../pet/moves.cjs');
const {tracks,packs}=require('../pet/catalog.cjs');
const {raster}=require('../tools/mochi.cjs');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function run(){
 const art=new Set(),native=new Set(),names=packs.flatMap(p=>p.actions.map(a=>a[0]));
 assert.equal(files().length,54);
 assert.equal(new Set(names).size,54);
 const ids=process.argv.slice(2).length?process.argv.slice(2).map(Number):names.map((_,i)=>i);
 for(const id of ids){
   const src=fs.readFileSync(files()[id]);
   const image=await sharp(src).metadata();
   assert.deepEqual([image.width,image.height,image.hasAlpha,image.format],[W*2,H*2,true,'webp']);
   assert(!image.pages||image.pages===1);
   const pack=Math.floor(id/9),row=id%9,name=names[id];
   for(let frame=0;frame<4;frame++){
     const bytes=await sharp(src).extract({left:frame%2*W,top:(frame>>1)*H,width:W,height:H}).raw().toBuffer();
     const key=hash(bytes);
     assert(!art.has(key),name+' repeated cel '+frame);
     art.add(key);
     let solid=0;
     for(let p=0;p<bytes.length;p+=4){
       const a=bytes[p+3];
       if(a<64)continue;
       solid++;
       const x=p/4%W,y=Math.floor(p/4/W);
       assert(x>0&&y>0&&x<W-1&&y<H-1,name+' painted over cell boundary');
     }
     assert(solid>.25*W*H&&solid<.84*W*H,name+' unexpected coverage '+solid/(W*H));
   }
   for(const count of [4,5,6,8]){
     const seen=new Set(Array.from({length:count},(_,i)=>pose(pack,row,i/count,count).frame));
     assert.deepEqual([...seen].sort(),[0,1,2,3],name+' lost a key pose at '+count+' frames');
   }
   const n=tracks[row].length-1;
   for(let j=0;j<n;j++){
     const v=cell(pack,row,j);
     const pixels=await (await raster(v)).raw().toBuffer();
     const key=hash(pixels);
     assert(!native.has(key),name+' frozen native frame '+j);
     native.add(key);
     let solid=0,margin=192;
     for(let p=0;p<pixels.length;p+=4){
       if(pixels[p+3]<=8)continue;
       const x=p/4%192,y=Math.floor(p/4/192);
       solid++;margin=Math.min(margin,x,191-x,y,207-y);
     }
     assert(solid>=8000&&solid<=33000&&margin>=5,name+' #'+j+' area '+solid+' margin '+margin);
   }
 }
 if(ids.length===54){assert.equal(art.size,216);assert.equal(native.size,342)}
 console.log('Validated',art.size,'individual illustrated poses and',native.size,'distinct 192×208 native frames in',ids.length,'actions.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
