'use strict';
// Import four separate illustrations from each transparent production sheet.
// Their quadrants need not be pixel-perfect. Find a path through transparent
// gutters rather than assuming an exact centre cut through boots or horns.
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const {packs}=require('../pet/catalog.cjs');
const root=path.join(__dirname,'..'),dir=path.join(root,'artwork/moves');
const name=id=>String(id).padStart(2,'0');
const pathFor=id=>path.join(dir,name(id)+'.webp');
const count=packs.reduce((n,pack)=>n+pack.actions.length,0);
const files=()=>Array.from({length:count},(_,i)=>pathFor(i));
const W=576,H=624;
function seam(span,length,cost){
 const lo=Math.floor(.35*span),hi=Math.ceil(.65*span),n=hi-lo;
 const history=new Int32Array(n*length);
 let prev=new Float64Array(n),next=new Float64Array(n);
 for(let i=0;i<length;i++){
   for(let j=0;j<n;j++){
     let best=prev[j],from=j;
     if(j>0&&prev[j-1]+.25<best){best=prev[j-1]+.25;from=j-1}
     if(j<n-1&&prev[j+1]+.25<best){best=prev[j+1]+.25;from=j+1}
     const x=lo+j,a=cost(x,i);
     next[j]=best+Math.max(0,a-6)**2+((x-span/2)/span)**2*18;
     history[i*n+j]=from;
   }
   [prev,next]=[next,prev];
 }
 let j=prev.indexOf(Math.min(...prev));
 const route=new Int32Array(length);
 for(let i=length-1;i>=0;i--){route[i]=lo+j;j=history[i*n+j]}
 return route;
}
function bounds(){
 return {left:Infinity,top:Infinity,right:-1,bottom:-1,area:0,weight:0,xsum:0,clipped:0};
}
function scan(rgba,w,h){
 const alpha=(x,y)=>rgba[4*(x+w*y)+3];
 const across=seam(h,w,(y,x)=>Math.max(alpha(x,y),alpha(x,y-1)));
 const down=Array.from({length:2},(_,r)=>seam(w,h,(x,y)=>
   Number(y>=across[x])===r?Math.max(alpha(x,y),alpha(x-1,y)):0));
 const quadrant=(x,y)=>{const r=Number(y>=across[x]);return r*2+Number(x>=down[r][y])};
 const boxes=Array.from({length:4},bounds);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=alpha(x,y);
   if(a<80)continue;
   const k=quadrant(x,y),b=boxes[k];
   b.left=Math.min(b.left,x);b.top=Math.min(b.top,y);
   b.right=Math.max(b.right,x);b.bottom=Math.max(b.bottom,y);
   b.area++;b.weight+=a;b.xsum+=a*x;
   if(a>=150&&(x===0||y===0||x===w-1||y===h-1||Math.abs(y-across[x]+.5)<1||Math.abs(x-down[k>>1][y]+.5)<1))b.clipped++;
 }
 for(const b of boxes){
   if(b.area<.045*w*h)throw Error('Incomplete or opaque-background source sheet');
   b.cx=b.xsum/b.weight;
   b.width=b.right-b.left+1;b.height=b.bottom-b.top+1;
   b.scale=Math.min((W-12)/b.width,(H-12)/b.height);
 }
 return {boxes,quadrant};
}
async function prepare(source,id){
 const {data,info}=await sharp(source).raw().toBuffer({resolveWithObject:true});
 if(info.channels!==4)throw Error(name(id)+' needs transparency');
 const {width:w,height:h}=info;
 const {boxes,quadrant}=scan(data,w,h);
 const max=boxes.map(b=>b.scale).sort((a,b)=>a-b);
 // Keep shoes anchored and preserve the intentional height loss on a crouch.
 // A long wing can still require a slightly smaller individual fit.
 const scale=max[0]*.30+max[1]*.48+max[2]*.22;
 const tiles=await Promise.all(boxes.map(async (b,k)=>{
   const left=Math.max(0,b.left-5),top=Math.max(0,b.top-5);
   const width=Math.min(w,b.right+6)-left,height=Math.min(h,b.bottom+6)-top;
   const raw={width,height,channels:4},pixels=Buffer.alloc(4*width*height);
   for(let y=top,i=0;y<top+height;y++)for(let x=left;x<left+width;x++,i+=4){
     const s=4*(x+w*y),a=data[s+3];
     if(a<=8||quadrant(x,y)!==k)continue;
     pixels.writeUInt32LE(data.readUInt32LE(s),i);
   }
   const zoom=Math.min(scale,b.scale,(W-2)/width,(H-2)/height);
   const tw=Math.round(width*zoom),th=Math.round(height*zoom);
   const center=.3*(left+width/2)+.7*b.cx;
   const x=Math.round(Math.max(1,Math.min(W-tw-1,W/2-(center-left)*zoom)));
   const y=H-1-th;
   const input=await sharp(pixels,{raw}).resize(tw,th,{fit:'fill'}).png().toBuffer();
   b.used=Math.round(100*zoom);
   return {input,left:x+(k%2)*W,top:y+(k>>1)*H};
 }));
 const out=await sharp({create:{width:2*W,height:2*H,channels:4,background:'#0000'}})
   .composite(tiles).webp({quality:96,effort:5,smartSubsample:true,alphaQuality:100}).toBuffer();
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(pathFor(id),out);
 return {id,bytes:out.length,edge:boxes.map(b=>b.clipped),scales:boxes.map(b=>b.used),
   areas:boxes.map(b=>Math.round(b.area*(b.used/300)**2))};
}
async function main(){
 const [src,...ids]=process.argv.slice(2);
 if(!src)throw Error('Usage: node tools/cels.cjs source-directory [NN ...]');
 for(const id of ids.length?ids.map(Number):Array.from({length:count},(_,i)=>i)){
   if(!Number.isInteger(id)||id<0||id>=count)throw Error('Invalid action');
   const png=path.join(src,name(id)+'.png');
   const master=fs.existsSync(png)?png:path.join(src,require('./keyframes.cjs').zipName(Math.floor(id/9),id%9));
   const result=await prepare(master,id);
   console.log(JSON.stringify(result));
 }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
// The offline pages use 2.25× native resolution. Encode once, then share a
// single URL per action inside each standalone HTML file. The full-size
// sheets above remain the source for rendering Codex and for image exports.
let urls;
async function prepareBrowser(){
 if(urls)return;
 const {createHash}=require('node:crypto');
 const cache=path.join(root,'.cache/moe');
 fs.mkdirSync(cache,{recursive:true});
 const images=[];
 for(const file of files()){
   const bytes=fs.readFileSync(file);
   const key=createHash('sha256').update(bytes).update(JSON.stringify(sharp.versions)).digest('hex').slice(0,20);
   const target=path.join(cache,'cels-432-91-opaque-'+key+'.webp');
   if(!fs.existsSync(target)){
     // Resampling premultiplied RGBA can leave the entire character at
     // alpha 254. Register the nearly opaque core at full opacity while
     // retaining translucent hair edges and every transparent pixel.
     const data=await sharp(bytes).resize(864,936).linear([1,1,1,255/250],[0,0,0,0])
       .webp({quality:91,effort:5,smartSubsample:true,alphaQuality:100}).toBuffer();
     fs.writeFileSync(target,data);
   }
   images.push('data:image/webp;base64,'+fs.readFileSync(target).toString('base64'));
 }
 urls=images;
}
function assets(){
 if(!urls)throw Error('Call prepareBrowser before creating offline pages');
 return urls;
}
module.exports={files,pathFor,prepare,W,H,prepareBrowser,assets};
