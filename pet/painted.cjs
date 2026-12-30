'use strict';
const {at,g,e,r,l,p,op,star,heart,puff,tau}=require('./draw.cjs');
const {tracks}=require('./catalog.cjs');
const artIds=['momo','sweet','flight','captain','hug','oops','dream','cruise','inspect'];
const petArt={
 id:'qunxing-art',name:'原画',
 description:'九张全身精绘。群星捧着脸等你，写代码时抱起小电脑，检查时举起放大镜。',
 actions:[
  ['星瞳托腮',3600,'指挥官，今天想做点什么？'],
  ['送来蛋糕',1670,'第一口留给你！'],
  ['展翼巡星',1710,'跟我去追那颗星星。'],
  ['挥手亮卡',2040,'今天的额度，也要全部用完哦！'],
  ['抱紧爱心',1960,'抱一下，庆祝成功！'],
  ['眼泪汪汪',2340,'呜……我再试一次。'],
  ['抱星小睡',4200,'星星好软，我等你哦。'],
  ['键盘发光',1800,'敲啦敲啦，马上就好。'],
  ['寻找小虫',2620,'嘘，我看到它了！']
 ]
};
const manifest={id:petArt.id,displayName:'群星 · 原画',description:petArt.description,spritesheetPath:'spritesheet.webp'};
const sin=t=>Math.sin(t*tau),cos=t=>Math.cos(t*tau);
const loop=t=>t-Math.floor(t),bloom=t=>Math.sin(Math.PI*loop(t));
const gold='#ffe6a2',white='#fffcff',mint='#8dffed',pink='#ff92bd',purple='#8954ba';
const gleam=(x,y,k,col=gold)=>star(x,y,.136*k,col,'#a762ae')+star(x,y,.064*k,white,'none');
const glow=(x,y,k,col)=>e(x,y,k*2.1,k*2.1,col+'27')+e(x,y,k,k,col+'57')+e(x,y,k*.46,k*.46,white);
const pair=fn=>fn(-1)+fn(1);
function trail(t,sign){
 return Array.from({length:6},(_,i)=>{
   const u=loop(t+i/6),d=sign*(146+30*u),y=98+12*i;
   const c=i%2?'#cdadff':mint;
   return op(bloom(u),l(`M${d} ${y}l${sign*(5+9*bloom(u))} -2`,c,1.5)+glow(d,y,1.2,c));
 }).join('');
}
// Work in a 192 × 208 cell. The unaltered, complete portrait has a fixed
// aspect ratio. Only its position, the ground shadow and the effects move.
function illustration(row,t,image='<portrait/>'){
 if(!Number.isInteger(row)||!tracks[row]||!Number.isFinite(t))throw RangeError('Unknown illustration');
 t=loop(t);
 let x=96,y=107+1.9*sin(t),back='',fore='';
 const a=sin(t),b=cos(t),q=sin(2*t),w=.5+.5*b;
 const sideLights=pair(d=>gleam(96+69*d,75+d*12+5*b,.41+.36*(1+d*a),d<0?mint:gold));
 switch(row){
 case 0:
  fore=pair(d=>{
   const u=loop(t+(d>0?.5:0));
   return heart(96+d*(68+7*sin(u)),78-47*u,.151*bloom(u),d*(21+11*sin(u)),pink,'#c15b91')+
     gleam(96+d*72,106+d*17+8*b,.7+.32*d*q);
  });
  fore+=glow(x-11,y-30,.94+.55*a,gold)+glow(x+8,y-37,.94+.48*b,gold);
  break;
 case 1:
  x+=5*a;y-=5*(1-cos(2*t));back=trail(t,1);
  fore=gleam(x+22,y+1,.75+.36*q,white)+gleam(x-20,y+13,.88+.39*b);
  fore+=pair(d=>puff(x+65*d,57+9*d*a,.086*(1+d*b),d<0?pink:gold,31*d*b));
  break;
 case 2:
  x+=5*b;y-=6+5*a;back=trail(t,1);
  fore=Array.from({length:5},(_,i)=>{
   const u=loop(t+i/5);
   return gleam(33+132*u,162+10*Math.sin(6*u+i)-36*u,.83*bloom(u),i%2?mint:gold);
  }).join('');
  break;
 case 3:
  fore=pair(d=>gleam(x+67*d,63+d*5+8*q,.7+.49*d*b));
  fore+=at(x-43,y-25,op(.55+.45*b,l('M-13-1l-6-2M-10-9l-5-6M-3-14l-1-7','#ffc3df',2.4)),a*5);
  fore+=glow(x+36,y+6,1.01+.52*a,mint);
  break;
 case 4:{
  const s=loop(t+.07);y=114-16*(4*s*(1-s));
  back=e(95,196,20+7*b,2.3,'#a076c944');
  for(let i=0;i<6;i++){
   const u=loop(t+i/6),d=i%2?1:-1;
   fore+=heart(x+d*(52+21*u+4*sin(u)),132-107*u,.161*bloom(u),d*26+7*sin(u),i%3?pink:'#ffc9e3','#ce6091');
  }
  fore+=gleam(x-22,y-15,.62+.38*a,white);break;
 }
 case 5:
  x+=1.65*sin(3*t);y+=1.6*q;
  fore=pair(d=>{
   const u=loop(t+(d>0?.5:0));
   return at(x+d*(52+20*u),68+52*u*u,
     p('M0-6Q9 5 0 6Q-9 5 0-6Z','#9be5ff','#5675b2',.95)+e(-1,2,1.3,1.3,white),-d*33,bloom(u));
  });
  fore+=op(w,at(158,35,l('M-2-6l6-5M3 1l8-1M0 8l6 4','#ffa9c6',2.4),9*a));
  break;
 case 6:
  y+=2.34*a-2;back=sideLights;
  for(let i=0;i<3;i++){
   const u=loop(t+i/3);
   fore+=at(139+22*u,54-35*u,l('M-5-4h10l-9 9h10','#b691ef',2.3),9*sin(u),bloom(u)*1.1);
  }
  fore+=gleam(x-26,y-4,.68+.31*b,white);break;
 case 7:
  y=107+1.14*q;
  fore=glow(x-20,y-1,2.1+.88*sin(3*t),mint)+gleam(x+6,y+10,.54+.32*a,mint);
  for(let i=0;i<3;i++){
   const u=loop(1.35*i+t);
   fore+=op(bloom(u),at(155+11*u,99-56*u,
    r(-9,-6,19,12,3,'#362b56','#bb9dff',1)+l('M-5-2l3 2-3 2M1 2h4',mint,1.35),-7+12*a,.75+.21*bloom(u)));
  }
  break;
 case 8:
  x+=2.8*a;fore=sideLights;
  fore+=at(x-47-12*b,y-6+13*q,e(0,0,4,4,'#ffffff57')+gleam(0,0,.87+.28*a,mint));
  fore+=op(w,gleam(x+26+5*q,y-40+4*a,1.1,white));break;
 }
 // Same vector string is consumed by the browser renderer and librsvg.
 return g('translate(-672 -100) scale(7)',back+at(x-66,y-88,image)+fore);
}
module.exports={artIds,petArt,manifest,illustration};
