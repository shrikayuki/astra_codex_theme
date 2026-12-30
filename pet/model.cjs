'use strict';
const {defs,e,op,heart,star,puff,tau,g,f,at,l}=require('./draw.cjs');
const viewBox='-672 -100 1344 1456';
const wave=t=>Math.sin(t*tau),loop=t=>t-Math.floor(t);
const pulse=u=>Math.sin(Math.PI*u)**1.4;
const gold='#ffe195',ice='#b8f9f4',pink='#ffa6d3',lilac='#d2b4ff';
const pinkSet=[0,9,12,24,45,46,47,51,53];
const nightSet=[18,21,23,50];
const codeSet=[7,25,32,34,43];
const starSet=[4,13,22,26,31,40,52];
function gleam(x,y,size,fill){
 return e(x,y,size*6.5,size*6.5,fill+'35')+
   star(x,y,.102*size,fill,'#8861a5')+
   e(x-.12,y-.5,.99*size,1.9*size,'#fffef4');
}
// Lightweight secondary animation. Effects live outside the face and never
// spin or deform the drawings. Positions are in Codex's 192 × 208 cell.
function lights({id,t,row}){
 const side=id%2===0?1:-1;
 if(pinkSet.includes(id)){
   return [0,.47].map((offset,i)=>{
     const u=loop(t+offset),d=i===0?side:-side;
     return op(.9*pulse(u),heart(96+d*(61+12*u+4*wave(u)),107-75*u,
       (.04+.076*pulse(u)),d*(17+12*wave(u)),i?'#ffcbe7':pink,'#cc639e'));
   }).join('');
 }
 if(nightSet.includes(id)){
   return [0,.44].map(offset=>{
     const u=loop(t+offset);
     return op(pulse(u),at(147+22*u+3*wave(u),69-45*u,
       l('M-3-3H3L-3 3H3','#aa85ea',1.65),-8+14*wave(u),.7+.61*u));
   }).join('');
 }
 if(row===1||row===2){
   const sign=row===1?-1:1;
   return [0,.37,.66].map((offset,i)=>{
     const u=loop(t+offset);
     return op(pulse(u),gleam(96+sign*(40+38*u),139+18*i-10*wave(u/2),.95-.48*u,[ice,gold,lilac][i]));
   }).join('');
 }
 if(codeSet.includes(id)){
   return [0,.33,.66].map((offset,i)=>{
     const u=loop(offset+t);
     return op(pulse(u),gleam(96+(i===0?-1:1)*(47+u*18+i*4),150-46*u-7*i,.73+.21*wave(u*2),i===2?gold:ice));
   }).join('');
 }
 if(starSet.includes(id)){
   return [-1,1].flatMap(d=>[0,.47].map((offset,i)=>{
     const u=loop(t+offset+(d>0?.1:0));
     return op(pulse(u),puff(96+d*(49+24*u),124-92*u+9*d,.08*pulse(u),[gold,pink,lilac,ice][i+(d>0?2:0)],d*78*u));
   })).join('');
 }
 if([5,14,41].includes(id)){
   const u=loop(t+.17);
   return op(pulse(u),at(160+11*u,52+66*u*u,l('M0-4Q-7 4 0 5Q7 4 0-4Z','#86bbff',2),-18))+
     gleam(28+3*wave(t),52+4*wave(t+.25),.65+.31*wave(t),ice);
 }
 return [-1,1].map(d=>{
   const a=loop(t+id*.105+d*.17);
   return gleam(96+d*(66+5*wave(a)),(d>0?51:88)+11*wave(a+.25),.72+.35*wave(a),d===side?gold:ice);
 }).join('');
}
// Canvas draws directly from the decoded sheet. Only the SVG fallback and
// still-photo export need an embedded, clipped image.
function picture({id,frame},url){
 if(!url)return `<cel action="${id}" index="${frame}"/>`;
 return `<svg width="192" height="208" viewBox="${frame%2*192} ${(frame>>1)*208} 192 208" overflow="hidden"><image width="384" height="416" xlink:href="${url}"/></svg>`;
}
function rig(v,url){
 const art=picture(v,url);
 const body=g(`translate(${f(v.x)} ${f(v.y)}) scale(${f(v.w/192)})`,art);
 return g('translate(-672 -100) scale(7)',body+lights(v));
}
function svg(v,width=672,bg='',url){
 const backdrop=bg?'<rect x="-672" y="-100" width="1344" height="1456" fill="'+bg+'"/>':'';
 return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBox}" width="${width}" height="${width*13/12}" stroke-linecap="round" stroke-linejoin="round">${backdrop}${rig(v,url)}</svg>`;
}
module.exports={rig,svg,viewBox,defs,lights};
