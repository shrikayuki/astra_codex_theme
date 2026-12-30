'use strict';
const {tracks,packs}=require('./catalog.cjs');

// Every column indexes a separate drawing, never a mirrored body or a
// stretched still. Cycles differ for an advancing step and a rocking gesture.
const cycles={
 settle: ['0123','01230','011230','01122330'],
 swing:  ['0123','01232','012321','01233210'],
 tap:    ['0123','01231','012312','01230123'],
 step:   ['0123','01230','012301','01230123'],
 leap:   ['0123','01230','012230','01122330']
};
const rhythm=[
 'settle','step','step','swing','leap','tap','swing','tap','swing',
 'settle','step','step','settle','leap','settle','swing','tap','settle',
 'settle','swing','swing','settle','leap','swing','swing','settle','settle',
 'swing','swing','step','settle','leap','tap','swing','tap','swing',
 'swing','step','step','swing','leap','settle','swing','tap','swing',
 'swing','settle','swing','swing','swing','settle','settle','settle','settle'
];
const wrap=n=>n-Math.floor(n);
const wave=u=>Math.sin(2*Math.PI*u);
const arc=u=>4*wrap(u)*(1-wrap(u));
function frameAt(id,t,count){
 const kind=rhythm[id];
 if(count){
   const i=[4,5,6,8].indexOf(count);
   if(i<0)throw Error('Unsupported Codex frame count');
   return Number(cycles[kind][i][Math.floor(t*count+.000001)%count]);
 }
 // The interactive player is not limited to Codex's row lengths.
 const c=kind==='swing'?'012321':kind==='step'||kind==='tap'?'01230123':
   kind==='leap'?'000112223300':'001122330';
 return Number(c[Math.floor(t*c.length+.000001)%c.length]);
}
function pose(which,row,time,count=0){
 if(!Number.isInteger(which)||!packs[which]||!Number.isInteger(row)||!tracks[row]||!Number.isFinite(time))throw Error('Invalid action');
 const t=wrap(time),id=9*which+row,frame=frameAt(id,t,count);
 const flying=[2,19,20,28,38].includes(id);
 const jumping=rhythm[id]==='leap',running=[1,10,11,29,37].includes(id);
 const swinging=id===48;
 // World-space travel only. Each drawing's aspect and scale stay constant
 // throughout the cycle, preserving the painted hands, eyes and silhouette.
 let w=178,dx=0,dy=0;
 if(jumping){
   w=159;
   const phase=count?Math.max(0,Math.min(1,(t-.05)/.76)):Math.max(0,Math.min(1,(t-.23)/.6));
   dy=-23*arc(phase);
 }else if(flying){
   w=166;dx=3.8*wave(t+.05);dy=-6+5.3*wave(t+.3);
 }else if(running){
   w=172;
   dy=-4.8*arc(4*t+.5);dx=(row===1?1:-1)*2.1*wave(2*t);
 }else if(swinging){
   w=168;dx=5*wave(t);dy=-5+4*wave(2*t+.25);
 }else if([24,27,47,52].includes(id)){
   w=174;dy=-1.8*(1+wave(t+.75));
 }
 return {id,row,t,frame,w,x:96-w/2+dx,y:202-w*13/12+dy};
}
function cell(which,row,col){
 const count=tracks[row].length-1;
 if(!Number.isInteger(col)||col<0||col>=count)throw Error('Invalid column');
 return pose(which,row,col/count,count);
}
module.exports={pose,cell};
