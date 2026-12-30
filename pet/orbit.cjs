'use strict';
// Additional navigator poses. Objects that touch a hand or the head share
// that joint's local coordinates, so the grip is preserved at any frame rate.
const {ink,violet,deep,paper,hair,milk,tau,f,at,rot,both,op,p,wash,l,e,r,star,heart,puff,knot}=require('./draw.cjs');
const C='#5b4882',sea='#90e2e8',sea2='#d8fcf9',sun='#ffe599',peach='#ffa1bb',purple='#b6a4ed';
const sin=t=>Math.sin(t*tau),cos=t=>Math.cos(t*tau),wave=t=>(1+cos(t))/2;
const unit=t=>t-Math.floor(t);
function phones(){
 const cup=at(357,504,
  r(-71,-115,122,224,57,'#957cc9',C,11)+r(-40,-110,118,211,52,sea,C,9)
  +r(-15,-91,79,174,38,sea2,C,6)+puff(22,-5,.53,sun,-8)+l('M10-65l14-7','#fff',10),8);
 return p('M-392 479Q-453 66-3 76Q437 69 395 470L337 444Q368 132 7 134Q-349 117-337 453Z',sea,C,10)
   +l('M-157 110 Q-9 63 167 111','#fff',13)+both(cup);
}
function note(x,y,a,scale,color){
 return at(x,y,l('M-29 16V-32L31-45V1',C,12)+p('M-29-32L32-45V-28L-29-16Z',color,C,5)
  +e(-43,21,23,16,color,C,7)+e(14,6,22,16,color,C,7),a,scale);
}
function envelope(){
 return r(-168,-101,336,209,26,sea2,C,10)+l('M-148 93L-36 -7M145 93L34-7',violet,8)
  +p('M-164-83Q-162-104-131-104H137Q160-102 165-83L25 24Q1 44-24 24Z',paper,C,8)
  +heart(1,18,.86,1,peach,C);
}
function laptop(t){
 const lamp=wave(2*t);
 return r(-266,90,532,44,18,'#d8ceff',C,10)+r(-241,-153,482,263,28,'#8272c0',C,12)
   +r(-224,-139,448,232,18,'#baacf5',deep,4)
   +wash('M-214 72L-74-139H-14L-155 92H-207Q-216 91-214 72','#fff4')
   +l('M-213-100V-117H-117',paper,9)+at(0,-23,knot(0,0,.96,0),0,.95)
   +e(194,72,8,8,lamp>.4?sea2:'#89d6bb',C,4)+puff(-170,-79,.43,sun,15)+star(144,29,.52,sea2,C);
}
function tools(){
 return p('M-29 103V-115Q-111-153-57-234L-26-157L29-172L39-247Q112-205 88-141Q71-112 29-100L28 102Q41 155-1 156Q-46 155-29 103Z',sea,C,11)
   +l('M-12-100V53','#fff',10)+e(-2,116,15,15,paper,C,7)+r(-30,-70,60,89,17,peach,C,5);
}
function glass(m){
 const half=p('M-93-135Q-101-57-28-15L-14 0H14L28-15Q101-57 93-135Z',sea2,C,8);
 const top=1-m;
 return both(l('M-114-135V138',C,18)+l('M-114-135V138',sun,7))
 +half+rot(180,0,0,half)
 +wash('M-58 '+f(-23-top*83)+'L58 '+f(-23-top*83)+'Q50-44 0-6Q-52-41-58 '+f(-23-top*83),sun)
 +wash('M-80 124L-73 106L0 '+f(100-m*65)+'L73 106 80 124Z','#ffa575')
 +l('M0-12V88','#f8b167',6)+l('M-71-103L-64-76M64 93L71 109',paper,11)
 +r(-138,-155,276,38,17,purple,C,8)+r(-138,116,276,38,17,purple,C,8);
}
function scope(){
 return r(-36,-43,397,87,18,'#eadbff',C,10)+r(39,-63,203,128,12,purple,C,9)
 +r(223,-85,192,170,20,sea,C,9)+r(218,-91,40,180,15,sun,C,9)
 +r(-9,-59,46,114,15,sun,C,8)+e(415,0,39,99,'#a187de',C,10)
 +e(418,0,24,80,'#553f7c',deep,6)+e(427,-35,9,22,sea2)+star(338,5,.85,paper,C)
 +l('M73-40H171M280-55H347',paper,10);
}
function orbit(v,row,t,{run,launch,glints,blinkAt,peak,scaleIn}){
 const a=sin(t),b=cos(t),m=wave(t),q=sin(2*t);
 switch(row){
 case 0:{
   const beat=cos(2*t);
   v.face=m>.64?'delight':'normal';v.blink=blinkAt(t,.45);v.mouth=m>.68?'open':'cat';
   v.roll=8*a;v.nod=19+22*beat;v.footTilt=12*beat;v.kick=15+15*q;v.flap=.5*q;
   v.tassel=17*sin(t-.16);v.faceFx=phones();v.scale=.927;
   v.left=[-303-21*b,635+19*beat-51*a,-13,'small'];
   v.right=[296+19*b,633+14*beat+51*a,13,'small'];
   v.fx=note(467,286-57*b,18+10*q,.95,peach)+note(-452,174+83*a,-17+7*b,.95,sea)
    +note(-521,394+28*b,5,.53,sun)+star(390,125+33*a,.41+.36*m,sun,C);
   break;
 }
 case 1:{
   Object.assign(v,{scale:.824,x:22*a,y:-127+22*b,lean:9+3*a,roll:-8+5*b,flap:q*.9,
     look:9,turn:18,flow:-49,fan:41+20*a,footTilt:2,face:'eager',mouth:'open',tassel:23+6*b,
     left:[-361,781-27*b,-41,'wave'],right:[322,659+95*a,52,'wave']});
   v.overlay=at(-65,1229,p('M-446-31Q-130 7 263-23Q434-36 452-107Q456 42 323 62Q-12 91-324 70Q-424 65-446-31Z',sea,C,12)
     +l('M-382 6Q-137 47 334 8',paper,11)+puff(232,21,.68,sun,13)+puff(143,32,.4,peach,-16),-5+3*a);
   v.behind=[0,1,2].map(i=>{const u=unit(t+i/3);return star(-244-335*u,1180-122*u+43*sin(u),
      scaleIn(u)*.75,i===2?sun:sea2,C)}).join('');
   v.fx=star(413,424+49*a,.67+.4*m,sun,C)+at(-437,645+62*b,l('M-119 35L0 0M-83 66L-25 49','#a986df',13));
   break;
 }
 case 2:{
   run(v,t,-1,0);
   v.front=at(-75,905+27*q,envelope(),-12+6*a,1.06);
   v.left=[-228,899+28*q,16,'small'];v.right=[86,861+25*q,-13,'small'];
   v.look=-8;v.roll=5+7*b;v.tassel=-23+8*b;
   v.fx+=heart(400,289-60*a,.86+ m*.25,12+13*a);
   break;
 }
 case 3:{
   const x=-315+21*a,y=777-55*m;
   v.roll=8*a;v.face='eager';v.wink=m>.55?1:0;v.mouth='open';v.tassel=11*b;
   v.right=[316+38*q,653+48*b,34+27*q,'wave'];v.left=[x,y,10,'small'];
   v.front=at(x,y,l('M0-177V93',C,28)+l('M0-177V93',sun,13)
    +e(0,-214,125,126,'#82dabf',C,12)+e(0,-214,106,106,'#dffff7',C,6)
    +l('M-61-210L-19-170 60-254','#458579',31),-9+8*a);
   v.fx=glints(t)+puff(-421,267+25*a,.57+.3*m,sun,9*b);
   break;
 }
 case 4:{
   launch(v,t,.94);v.mouth='open';v.face=m<.73?'delight':'normal';
   const shower=Array.from({length:22},(_,j)=>{
     const u=unit(t+j*.381966),side=j%2?1:-1;
     const x=side*((156+j%5*56)+127*u+39*sin(u+j*.47));
     const y=75+(j%4)*49+955*u*u;
     return at(x,y,r(-9,-23,18,46,6,[sea,peach,sun,purple][j%4],C,4),
        360*u*(1+j%3),scaleIn(u)*(.77+.39*wave(j+u*2)));
   }).join('');
   v.fx=shower+heart(-390,429+57*a,.92,18*b)+puff(424,245+71*a,1.06,sun,24*b);
   break;
 }
 case 5:{
   const turn=cos(2*t-.09),x=275+15*a,y=881-39*turn;
   v.face='squeeze';if(b<.1)v.face='plead';
   v.roll=-5+6*q;v.nod=23*turn;v.look=8;v.lookY=7;v.mouth=turn<.1?'oh':'sad';
   v.right=[x,y,13-12*turn,'small'];v.left=[-109,855+41*turn,18];
   v.front=at(x,y,tools(),27+28*turn,1.22);
   v.fx=at(-381,289+47*b,p('M0-64L73 49Q82 65 49 65H-57Q-82 65-70 42Z',sun,C,9)+l('M0-23V9',C,16)+e(0,37,9,9,C),-6-7*a)
    +star(441,594+51*turn,.31+.85*(1+turn)*.5,sun,C)
    +at(-325,485-18*q,p('M0-51Q-11-32-33 0Q-47 55 0 55Q49 54 29 3Z',sea,C,6),14);
   break;
 }
 case 6:{
   const y=957+13*b,turn=180*(1-Math.cos(tau*Math.max(0,(t-.82)/.18)*.5))/2;
   v.roll=-5+11*a;v.look=6*a;v.lookY=10;v.mouth='oh';v.nod=10+17*b;
   v.front=at(0,y,glass(Math.min(t/.82,1)),turn,1.09);
   v.left=[-136-44*peak(t,.91,.12),y-32,15,'small'];v.right=[136+44*peak(t,.91,.12),y-32,-15,'small'];
   v.fx=[0,1,2].map(i=>e(328+57*i,228-52*wave(t-.15*i),16,16,i===0?sea:i===1?peach:sun,C,6)).join('');
   break;
 }
 case 7:{
   v.look=9*a;v.lookY=8;v.nod=16+10*cos(3*t);v.roll=4*a;v.blink=blinkAt(t,.734);
   v.face='normal';v.mouth='cat';v.left=[-147,974+47*sin(3*t),18];v.right=[147,974-54*sin(3*t),-23];
   v.overlay=at(0,1044+4*q,laptop(t),-1.2*b);
   v.fx=at(-358,564+35*a,r(-96,-70,192,140,25,sea2,C,9)+l('M-49-26L-19 0-49 24M7 25H53',C,13),-12+7*a,.86)
     +star(389,512+31*q,.64+.48*m,sun,C)+puff(430,359-30*a,.51+.26*m,sea,15*a);
   break;
 }
 case 8:{
   const angle=-14+12*a,x=86+19*b,y=586+30*q;
   v.roll=3+4*b;v.wink=1;v.look=7;v.lookY=-5;v.mouth='oh';v.tassel=13*b;
   v.left=[x-4,y+110,37,'small'];v.right=[x+212,y+61+36*a,-9,'small'];
   v.front=at(x,y,scope(),angle,.95);
   v.fx=[0,1,2].map(i=>star(435+64*i,293-60*i+42*b,.36+.65*wave(t+i/3),i===1?sea:sun,C)).join('')
     +at(-391,326+29*a,e(0,0,60,60,purple,C,8)+p('M-57-26C-207 41 209 41 57-26Q101 10 0 4Q-89 2-57-26Z',sun,C,6),-24+8*b);
   break;
 }
 }
}
module.exports={orbit};
