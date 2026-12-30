'use strict';
// Shared artwork and motion sampler for the video and the README loop.
// The only static layer is the stellar backdrop. Both kinds of companion
// are rendered from the same source functions used by the desktop packs.
const path=require('node:path');
const sharp=require('sharp');
const {emblem}=require('../ui/art.cjs');
const {packs,tracks}=require('../pet/catalog.cjs');
const {petArt}=require('../pet/painted.cjs');
const {pose}=require('../pet/moves.cjs');
const {raster}=require('./mochi.cjs');
const {paintedRaster}=require('./painted.cjs');

const W=1440,H=900,FPS=20;
const order=[4,5,0,1,2,3];
const colors=['#c6b4ff','#ffa8d3','#edc3ff','#ffbd9c','#ffe49d','#93e2ff'];
const out=file=>path.join(__dirname,'../dist',file);
const painted=row=>({row,painted:true,action:petArt.actions[row]});
const animated=(pack,row)=>({row,pack,action:packs[pack].actions[row]});
const pages=[
  ...[0,1,2,3,5,6,7,8,4].map((row,page)=>({
    page,row,frames:[66,52,50,52,46,52,42,48,46][page],
    items:order.map(pack=>animated(pack,row))
  })),
  ...[[3,0,4],[2,1,6],[7,5,8]].map((rows,page)=>({
    painted:true,page,frames:[54,48,52][page],items:rows.map(painted)
  }))
];
const card={compact:true,frames:44,items:[animated(4,3),animated(0,0),animated(4,7)]};
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ink='#f7f4ff',dim='#b1bcdd';
function text(x,y,size,value,color=ink,{anchor='middle',weight=500,serif=false,spacing=0}={}){
  const font=serif?'Noto Serif CJK SC, Songti SC, SimSun, serif':'Noto Sans CJK SC, Microsoft YaHei, PingFang SC, sans-serif';
  return `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" letter-spacing="${spacing}">${escape(value)}</text>`;
}
const star=(x,y,n=6,c=ink)=>`<path transform="translate(${x} ${y}) scale(${n/10})" fill="${c}" d="M0-10C.9-2.2 2.2-.9 8 0C2.2.9.9 2.2 0 10C-.9 2.2-2.2.9-8 0C-2.2-.9-.9-2.2 0-10"/>`;
const logo=(x,y,size)=>emblem.replace('<svg ',`<svg x="${x}" y="${y}" width="${size}" height="${size}" `).replaceAll('<use href=','<use xlink:href=');
const defs=`<defs>
 <linearGradient id="slate" x2=".2" y2="1"><stop stop-color="#202649" stop-opacity=".72"/><stop offset="1" stop-color="#090e26" stop-opacity=".93"/></linearGradient>
 <linearGradient id="edge" x2=".7" y2="1"><stop stop-color="#b0a6ee" stop-opacity=".5"/><stop offset=".46" stop-color="#68649d" stop-opacity=".29"/><stop offset="1" stop-color="#6068a3" stop-opacity=".46"/></linearGradient>
 <linearGradient id="rule"><stop stop-color="#a99bfc" stop-opacity="0"/><stop offset=".5" stop-color="#baaaff" stop-opacity=".65"/><stop offset="1" stop-color="#b9b5ff" stop-opacity="0"/></linearGradient>
 <radialGradient id="shadow"><stop stop-color="#03041c" stop-opacity=".97"/><stop offset="1" stop-color="#06081a" stop-opacity="0"/></radialGradient>
 ${colors.map((c,i)=>`<radialGradient id="mist${i}"><stop stop-color="${c}" stop-opacity=".35"/><stop offset=".56" stop-color="${c}" stop-opacity=".11"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
</defs>`;
function header(scene){
  if(scene.compact)return logo(15,10,36)+text(59,39,28,'群星',ink,{anchor:'start',serif:true,weight:700,spacing:3})
    +'<path d="M139 17v23" stroke="#767696"/>'+text(155,36,18,'Codex 龙娘桌宠',dim,{anchor:'start'})
    +star(602,28,6,'#f5c6ff')+text(636,35,16,'精绘  54 动作','#ded5ff',{anchor:'start',spacing:1});
  const total=scene.painted?3:9;
  const number=String(scene.page+1).padStart(2,'0');
  const tint=scene.painted?'#f2c1ee':'#c8bcff';
  const title=scene.painted?'典藏':'精绘';
  const label=scene.painted?'星光特效':tracks[scene.row][0];
  return logo(35,23,63)+text(115,72,46,'群星',ink,{anchor:'start',serif:true,weight:700,spacing:6})
    +'<path d="M245 36v38" stroke="#8886b8" stroke-opacity=".55" stroke-width="2"/>'
    +text(270,66,27,'Codex 龙娘桌宠','#d3d8f2',{anchor:'start',spacing:1})
    +'<path d="M512 54h430" stroke="url(#rule)" stroke-width="1.4"/>'
    +star(726,54,8,'#e6dbff')+star(705,54,3,'#c8a8fb')+star(747,54,3,'#c8a8fb')
    +`<rect x="1009" y="32" width="112" height="46" rx="23" fill="${tint}" fill-opacity=".10" stroke="${tint}" stroke-opacity=".48"/>`
    +star(1033,55,7,tint)+text(1075,64,24,title,tint,{spacing:3,weight:700})
    +text(1201,64,24,label,'#e4e1f9',{spacing:2})+text(1314,65,28,number,ink,{weight:700})
    +text(1348,65,23,'/',dim)+text(1377,65,23,'0'+total,dim);
}
function panel(scene,index){
  const {painted:large,compact}=scene;
  const item=scene.items[index],col=index%3;
  const x=compact?134+244*col:260+460*col;
  const y=compact?57:large?109:109+387*Math.floor(index/3);
  const w=compact?232:440,h=compact?290:large?755:368;
  const size=compact?228:large?492:288;
  const top=y+(compact?3:large?27:4);
  const middle=top+Math.floor(size*13/24);
  const radius=compact?94:large?188:131;
  const tint=compact?[0,1,5][index]:large?[0,1,5][index]:index,c=colors[tint];
  const round=compact?14:24;
  let svg=`<rect x="${x-w/2}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="url(#slate)" stroke="url(#edge)" stroke-width="${compact?1:1.4}"/>
    <g transform="translate(${x} ${middle})">
      <ellipse rx="${w*.495}" ry="${size*.54}" fill="url(#mist${tint})"/>
      <circle r="${radius}" fill="none" stroke="${c}" stroke-width="1" stroke-opacity=".20"/>
      <circle r="${radius+6}" fill="none" stroke="${c}" stroke-opacity=".31" stroke-width="1.3" stroke-dasharray="1.2 8"/>
      <ellipse rx="${w*.48}" ry="${radius*.41}" fill="none" stroke="${c}" stroke-opacity=".18" transform="rotate(-23)"/>
      <ellipse cy="${size*.465}" rx="${size*.40}" ry="${size*.063}" fill="url(#shadow)"/>
      ${star(-radius*.75,-radius*.664,compact?4:8,c)}
      ${star(radius*.86,radius*.505,compact?5:8,c)}
      ${star(radius*.935,-radius*.68,compact?2.5:5)}
    </g>`;
  let seed=(index+21)*1183;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let j=0;j<(large?72:26);j++){
    const dx=x+(random()-.5)*(w-25),dy=middle+(random()-.5)*size;
    svg+=`<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${(.45+random()).toFixed(2)}" fill="${c}" opacity="${(.12+random()*.57).toFixed(2)}"/>`;
  }
  const name=item.action[0];
  if(compact){
    svg+=text(x,y+h-14,19,name,ink,{weight:700,spacing:2});
  }else if(large){
    const rule=y+570;
    svg+=`<path d="M${x-181} ${rule}h362" stroke="url(#rule)" stroke-width="1.3"/>`
      +star(x,rule,8,c)+star(x-17,rule,3,c)+star(x+17,rule,3,c)
      +text(x,rule+70,40,name,ink,{serif:true,weight:700,spacing:4})
      +text(x,rule+127,22,item.action[2],'#d6d5ef',{spacing:.5});
  }else{
    const tag=x-44-name.length*14,baseline=y+h-23;
    svg+=`<rect x="${tag}" y="${baseline-29}" width="72" height="37" rx="11" fill="${c}" fill-opacity=".12"/>`
      +text(tag+36,baseline-2,20,packs[item.pack].name,c,{weight:700,spacing:1})
      +text(x+44,baseline,27,name,ink,{weight:700,spacing:1});
  }
  return {svg,top,left:x-size/2,size,item,guard:large?(size-w)/2:0};
}
const skies=new Map();
async function stage(scene){
  const width=scene.compact?756:W,height=scene.compact?364:H;
  const raw={width,height,channels:3};
  if(!skies.has(width))skies.set(width,await sharp(path.join(__dirname,'../artwork/orbit.png'))
    .resize(width,height).removeAlpha().raw().toBuffer());
  const layers=scene.items.map((_,n)=>panel(scene,n));
  const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">${defs}
    <rect width="100%" height="100%" fill="#090d26" opacity=".38"/>
    ${header(scene)}${layers.map(l=>l.svg).join('')}</svg>`);
  const plate=await sharp(skies.get(width),{raw}).composite([{input:svg}]).removeAlpha().raw().toBuffer();
  const length=scene.compact?3300:1000*scene.frames/FPS;
  for(const layer of layers){
    const cycles=Math.max(1,Math.round(length/layer.item.action[1]));
    layer.period=scene.frames/cycles;
    if(cycles>1&&Number.isInteger(layer.period))layer.cache=[];
  }
  return {plate,layers,raw};
}
async function sprite(layer,frame){
  const {item,period,size,cache}=layer;
  const index=frame%period;
  if(cache?.[index])return cache[index];
  const t=index/period;
  const image=item.painted?await paintedRaster(item.row,t,size):await raster(pose(item.pack,item.row,t),size);
  const pixels=await image.ensureAlpha().raw().toBuffer();
  if(cache)cache[index]=pixels;
  return pixels;
}
// Blend only the sprite bounds. The static artwork never needs to be rasterised
// again, and repeated cycles reuse completed frames rather than redrawing them.
function stamp(dst,width,layer,pixels){
  const {top,left,size,guard}=layer;
  for(let y=0,s=0;y<size*13/12;y++){
    let d=((y+top)*width+left)*3;
    for(let x=0;x<size;x++,s+=4,d+=3){
      let a=pixels[s+3];
      if(!a)continue;
      if(guard){
        // Soften only off-stage spark trails at the edge of an artwork panel.
        const edge=Math.min(x,size-1-x)-guard;
        if(edge<=0)continue;
        if(edge<18)a=Math.round(a*edge/18);
      }
      if(a===255){
        dst[d]=pixels[s];dst[d+1]=pixels[s+1];dst[d+2]=pixels[s+2];
      }else{
        const b=255-a;
        for(let c=0;c<3;c++)dst[d+c]=((pixels[s+c]*a+dst[d+c]*b+127)/255)|0;
      }
    }
  }
}
async function render(stage,n){
  const {plate,raw,layers}=stage;
  const frame=Buffer.from(plate);
  // Two SVGs at a time leave the rest of the computer available.
  for(let i=0;i<layers.length;i+=2){
    const batch=layers.slice(i,i+2);
    const pixels=await Promise.all(batch.map(l=>sprite(l,n)));
    batch.forEach((layer,j)=>stamp(frame,raw.width,layer,pixels[j]));
  }
  return frame;
}
module.exports={stage,render,pages,card,FPS,W,H,out};
