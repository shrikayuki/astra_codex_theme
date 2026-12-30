'use strict';
const {l,p,e,r,f,g,at,rot,mirror,op,star,heart,puff,tau}=require('./draw.cjs');
const {question,tear,zzz,bounceMark,flick}=require('./props.cjs');
const sin=t=>Math.sin(t*tau),cos=t=>Math.cos(t*tau),wave=t=>(1+cos(t))/2;
const phase=t=>t-Math.floor(t);
const clamp=n=>Math.max(0,Math.min(1,n));
const ease=n=>clamp(n)**2*(3-2*clamp(n));
const pulse=(t,c,w)=>ease(1-Math.abs(phase(t-c+.5)-.5)/w);
const both=cb=>cb(-1)+cb(1),pink='#ff8bb3',sun='#ffdf81',edge='#98528c',mint='#a1ffe8';
function glint(t){
 return star(351,327+51*cos(t),.39+.51*wave(t),sun,edge)
   +star(-422,487-78*sin(t),.38+.4*wave(t+.3),'#fffaf3','#cf98ed');
}
function love(t,n=4){
 let s='';
 for(let k=0;k<n;k++){
   const u=phase(t+k/n),d=k%2?1:-1;
   s+=heart(d*(322+101*u+54*sin(.6*u+k)),489-487*u,1.4*Math.sin(Math.PI*u),19*d+14*sin(u),
     k%3?pink:'#ffc5e6','#c34277');
 }
 return s;
}
function nebula(t){
 return Array.from({length:11},(_,i)=>{
   const u=phase(t+i/11),d=i%2?1:-1;
   return star(d*(320+179*sin(.5*u)+55*sin(u+i*.04)),1062-1010*u,.98*Math.sin(u*Math.PI),i%3?sun:mint,edge);
 }).join('');
}
function poseLegs(v,lift=0,swing=0){
 v.lleg=[-54-swing,1199-lift,-4-swing*.1,-58-swing*.18,1024-lift*.44];
 v.rleg=[59+swing,1199-lift,4+swing*.13,60+swing*.2,1024-lift*.44];
}
function compose(id,t){
 const a=sin(t),b=cos(t),s=sin(t-.15),m=wave(t),w=wave(2*t),q=sin(2*t);
 const v={captain:true,u:t,beat:a,x:0,y:-12+6*a,scale:.955,lean:1.4*s,
  roll:3.8*a,nod:8*b,hx:4*a,turn:6*s,fringe:6*sin(t-.1),sway:15*sin(t-.17),tassel:8*sin(t-.18),tail:b,tailY:s,
  faceGlass:'',gazeX:3*a,gazeY:0,mood:'soft',blink:pulse(t,.59,.045)+pulse(t,.647,.024),wink:0,blush:.72,mouth:'closed',jaw:.91,
  fan:4*w,dip:14*a,flap:.55*s,bank:0,prop:'',left:[-246+16*a,763+15*b,-142],right:[246-14*a,760-15*b,146],
  behind:'',fx:'',overlay:'',patAlpha:0};
 poseLegs(v);
 switch(id){
 case 0:{
   v.prop='pass';v.right=[246-18*b,717-37*a,16,'small'];v.left=[-265-24*b,789-22*q,-143,'wave'];
   v.roll=5*sin(t+.02);v.turn=9*s;v.mouth=b>.68?'open':'closed';v.jaw=.53+.45*m;
   v.flap=.72*sin(t*2-.19);v.gazeX=6*sin(t-.08);v.fx=glint(t);
   break;
 }
 case 1:{
   const stride=cos(t),air=1-stride*stride;
   Object.assign(v,{scale:.91,x:-67,y:-25-62*air,lean:6.3,roll:4*b,nod:14*q,turn:26,fringe:-9,
    gazeX:6,gazeY:-3,mouth:'open',jaw:.68+.31*w,flap:sin(2*t-.16),tail:1,tailY:-.2+a*.53,
    sway:-22+12*cos(2*t-.15),dip:-38*air,fan:40*air,tassel:24+7*q,
    left:[-167+106*b,691+70*b,-35+85*b],right:[190-117*b,677-69*b,56+97*b]});
   v.lleg=[-60+127*stride,1176-126*Math.max(-a,0),18+37*stride,-42+68*stride,1009-68*air];
   v.rleg=[55-142*stride,1161-160*Math.max(0,a),12-23*stride,43-79*stride,1004-71*air];
   v.fx=[0,1,2].map(i=>{
     const u=phase(t+i/3),k=Math.sin(u*Math.PI);
     return at(-370-124*u,759+124*i+50*u,l('M-40 0L70-17M-12 23L38 16','#d9baff',11),0,k)
       +star(-167-265*u,1205+57*u,k*.59,sun,edge);
   }).join('');break;
 }
 case 2:{
   Object.assign(v,{scale:.85,x:49,y:-124-44*b,lean:-9+a*4,roll:8*b,turn:-16,hx:-16,
    sway:29+13*s,tassel:-18-12*b,fan:68,flap:1.2*sin(2*t),bank:.13,gazeX:-6,tail:-.4,tailY:a,
    left:[-333,553+43*q,-56,'wave'],right:[284,647+34*b,122,'wave'],mouth:'open',jaw:.69+.29*m});
   v.lleg=[-83,1160+32*a,-6+19*b,-98,1024+18*a];
   v.rleg=[164,1060-44*a,32+7*b,61,1015-16*a];
   v.fx=nebula(t)+at(456,683-70*b,l('M-34-12L101 48M-75 12L47 73M19-37L74-10','#acf1ff',10),-12);
   break;
 }
 case 3:{
   v.lean=-3*a;v.roll=-6+4.5*a;v.nod=-5+13*b;v.wink=m>.64?1:0;
   v.left=[-332-28*q,416+39*b,-31+23*q,'wave'];v.prop='pass';v.right=[281,732-26*b,11];
   v.mouth='open';v.jaw=.83+.23*m;v.tassel=10*b;v.flap=q*.74;
   v.lleg=[-151,1076-31*a,29+7*b,-61,1004];
   v.fx=love(t,2)+star(-440,305+45*b,.76+.35*m,sun,edge);
   break;
 }
 case 4:{
   const u=clamp((t-.09)/.76),h=4*u*(1-u),d=pulse(t,.96,.14);
   Object.assign(v,{scale:.91-.101*h,y:-18-236*h+7*d,lean:5.2*a,roll:-6*b,nod:32*d-11*h,hx:14*b,
     dip:38*q-32*h,flap:1.11*sin(t-.17),fan:108*h,tassel:21*s,fringe:13*a,
     tail:-.55+.36*a,tailY:1-1.7*h,mood:h>.25?'joy':'soft',
     mouth:'open',jaw:.6+.48*h,left:[-225-127*h,727-473*h,-116+92*h,'wave'],
     right:[231+127*h,729-470*h,121-97*h,'wave']});
   poseLegs(v,28*h,22*h);v.rleg[1]-=123*h;v.rleg[0]+=89*h;v.rleg[2]+=33*h;
   v.fx=nebula(t)+both(d=>heart(d*(434+31*b),275-201*h,1.2*h,d*16,pink,edge));
   v.behind=e(0,1275,149-67*h,13,'#c78bff65');
   break;
 }
 case 5:{
   const cry=pulse(t,.44,.393);
   Object.assign(v,{mood:cry>.79?'squish':'worry',mouth:'pout',roll:7*b,nod:27+12*q,blush:.99,
      left:[-123+19*q,533+19*b,-12],right:[123-17*q,531-19*b,12],flap:-.76*m,tailY:.91});
   v.fx=both(d=>tear(d*(318+49*cry),485-89*cry,.62+.63*cry,d*27))+at(339,202+48*a,
    p('M-5-61L65 40Q85 59 51 61H-56Q-79 59-63 36Z','#ffdd96',edge,7)
    +l('M0-24V9',edge,14)+e(0,34,8,8,edge),18*a);
   v.fx+=op(pulse(t,.81,.192),flick(-346,266+16*q,-11,.77));
   break;
 }
 case 6:{
   Object.assign(v,{mood:'thinking',gazeX:7*b,gazeY:-6,turn:7*a,roll:7+7*b,nod:4+8*q,mouth:m>.36?'o':'closed',
    left:[-168,810+15*b,-147],right:[59+14*b,539+10*q,27,'point'],flap:.18*b,tassel:-11*b});
   v.fx=question(374+13*a,245+21*b,6+12*a,.92+.13*m)
     +star(448,373+25*a,.45+.43*m,'#aceaff','#7c69ac')
     +e(245,388+33*a,12,12,'#ffdff2',edge,4)+e(281,334+37*a,18,18,'#fff5d8',edge,4);
   break;
 }
 case 7:{
   const key=sin(3*t);
   Object.assign(v,{gazeX:7*a,gazeY:8,nod:16+7*key,roll:2.7*s,lookY:9,mouth:'shy',
    left:[-133+37*a,731+24*key,155],right:[146+12*a,733-26*key,-154],prop:'keyboard',
    flap:.55*cos(3*t-.14),tassel:6*a});
   v.fx=at(-349,514+24*b,r(-106,-61,212,122,18,'#40355d','#c8abe7',6)+l('M-66-25L-31 2-66 28M1 27H51',mint,12),-13+6*a)
       +at(343,445-46*a,l('M-44-28L-69 0-44 24M41-23L68 0 38 28M15-43L-12 45','#ffcee5',15),9+7*b);
   break;
 }
 case 8:{
   const x=77+34*a;
   v.prop='scope';v.left=[-154,739+29*b,-110];v.right=[x+54,563+22*b,20];
   v.roll=5*s;v.turn=10*a;v.gazeX=8*a;v.gazeY=6*b;v.wink=-1;v.mouth=m>.58?'open':'o';
   v.fx=star(312+23*q,335-21*b,.64+.58*m,sun,edge)+star(419,373+17*a,.38+.34*m,'#defeff',edge)
     +op(pulse(t,.49,.21),flick(-376,225,-23,.83));
   break;
 }
 case 9:{
   const press=.5+.5*cos(2*t);
   v.mood=press>.26?'squish':'joy';v.mouth='open';v.jaw=.57+.34*press;v.blush=1.16;
   v.lean=-4*b;v.roll=8*a;v.hx=-21*a;v.nod=29*press;v.tassel=18*s;v.flap=.75*q;
   v.left=[-144-21*a,491+19*q-21*a,29,'wave'];v.right=[144-21*a,493+18*q+21*a,-29,'wave'];
   v.lleg=[-129,1061-20*b,32+6*a,-58,1012];
   v.fx=both(d=>puff(d*(368+18*q),267+74*d*a,.88+.19*press,d<0?pink:'#bd95ff',20*d*a)
     +star(d*(415+35*a),409-38*d*b,.49+.35*press,'#ffe28a',edge));
   break;
 }
 case 10:{
   const happy=wave(2*t),tilt=sin(t+.13);
   Object.assign(v,{scale:.924,patAlpha:1,patX:46+35*tilt,patY:-137+84*happy+7*b,patAngle:5*a,
     hx:18*tilt,nod:60*happy,roll:-7+6*a+4*q,fringe:11*sin(2*t-.06),sway:19*sin(2*t-.1),tassel:17*s,
     blush:.92,mood:happy>.3?'joy':'sleep',mouth:happy>.39?'open':'shy',jaw:.59+.36*happy,
     left:[-116-16*q,644+36*happy,19],right:[118-11*b,649+42*happy,-17],flap:.78*q,tailY:2*happy-1});
   v.fx=love(t,4)+heart(0,52+26*happy,.77+.16*m,-14+13*b)+op(happy,bounceMark(-232,38,-13,.69));
   break;
 }
 case 11:{
   const hug=wave(t-.34);
   v.prop='heart';v.mood=hug>.59?'joy':'soft';v.blush=1;v.mouth=hug>.47?'shy':'open';
   v.roll=11*a;v.nod=32*hug;v.lean=-3*a;v.flap=q;
   v.left=[-135+23*hug,712+25*b,32];v.right=[135-23*hug,714+22*b,-32];
   v.rleg=[121,1140+31*a,-12+10*b,53,1026];
   v.fx=love(t,6);
   break;
 }
 case 12:{
   v.scale=.82;v.y=-131+34*b;v.lean=10*a;v.roll=-6*a;v.nod=8*q;v.tassel=19*s;v.hx=-15*a;
   v.faceGlass='';v.flap=q;v.tailY=-.2-a*.68;v.sway=-28*s;v.dip=42*b;v.mood='joy';v.mouth='open';v.jaw=.66+.34*w;
   v.left=[-327,544+93*s,-85+27*b,'wave'];v.right=[323,529-91*s,87-26*b,'wave'];
   v.lleg=[-132-55*a,1141+48*a,13+25*a,-61-37*a,1005+28*a];
   v.rleg=[111-65*a,1121-57*a,-6+17*a,72-34*a,1021-20*a];
   v.fx=glint(t)+both(d=>op(wave(t+d*.08),flick(389*d,414+64*b,d*22,.72)));
   break;
 }
 case 13:{
   const peek=wave(t-.4);
   v.scale=.856;v.x=-65+70*peek;v.lean=15+7*peek;v.roll=4+6*b;v.fx='';
   v.prop='edge';v.left=[-264,590-11*a,20];v.right=[284+27*q,404+26*b,27+19*q,'wave'];
   v.mood=peek>.68?'joy':'soft';v.gazeX=7;v.mouth='open';v.jaw=.43+.53*peek;v.tail=-.5;v.tailY=.87;
   v.lleg=[-171,1148+49*a,29+8*a,-54,995];v.rleg=[76,1176-56*peek,-6,67,1009];
   v.fx=op(pulse(t,.45,.31),heart(534,174+38*b,.87,11));
   break;
 }
 case 14:{
   v.mood='sleep';v.nod=28+18*s;v.roll=-9+5*a;v.mouth='sleep';v.blink=1;v.flap=.17*b;v.tailY=.78+.14*a;
   v.left=[-113,614+12*a,37];v.right=[-57,655+14*a,-27];v.tassel=3.6*b;
   v.fx=zzz(378+24*b,244-78*m,.74+.19*a,-9+9*b)+op(.21+.4*m,zzz(482,154-73*m,.54+.1*b,16));
   break;
 }
 case 15:{
   const bite=1-pulse(t,.4,.313),chew=pulse(t,.64,.258);
   v.prop='snack';v.bite=bite;v.mouth=bite<.37?'open':'shy';v.jaw=1.09-.38*bite;v.blush=.69+chew*.31;
   v.nod=19+18*cos(3*t);v.roll=2.6*a;v.gazeY=7;v.mood=chew>.12?'joy':'soft';v.flap=.76*q;
   v.left=[-65,586+141*bite+v.nod,24];v.right=[81,588+141*bite+v.nod,-17];
   v.fx=op(1-bite,both(d=>flick(d*313,412+35*a,44*d,.88)))+star(363,287+17*b,.61+.5*m,mint,edge)
      +op(chew,heart(-348,220-81*chew,.98,19,pink,edge));
   break;
 }
 case 16:{
   const cast=wave(t+.29);
   v.prop='spell';v.scale=.88;v.y=-51-36*b;v.nod=17-28*cast;v.gazeY=8-21*cast;
   v.left=[-229-69*cast,745-117*cast,-26,'wave'];v.right=[227+69*cast,739-112*cast,26,'wave'];
   v.flap=1.18*a;v.fan=67*cast;v.mouth='open';v.jaw=.62+.43*cast;v.roll=2.1*a;v.sway=18*a;
   v.fx=nebula(t)+[0,1,2,3].map(i=>{
     const u=phase(t+i/4),d=i%2?-1:1;
     return puff(d*(174+223*sin(u/2)),797-698*u,Math.sin(u*Math.PI)*1.12,i%2?sun:mint,90*u);
   }).join('');
   break;
 }
 case 17:{
   const kiss=pulse(t,.35,.28),send=ease((t-.35)*3.8)-ease((t-.74)*4.1);
   v.left=[-178-78*a,728+17*b,-142,'wave'];v.right=[155-111*kiss+169*send,696-194*kiss-154*send,-15+77*send,send>.27?'wave':'small'];
   v.roll=-8+7*b;v.wink=t<.85?1:0;v.mouth=kiss>.21?'pout':'open';v.jaw=.73+.2*b;
   v.gazeX=8;v.flap=.8*q;v.tassel=15*s;v.rleg=[129,1135+34*b,-23,60,999];
   const u=clamp((t-.29)/.65);
   v.fx=love(t,2)+heart(56+424*u,519-337*u,Math.sin(Math.PI*u)*2,22*u,'url(#qxLove)',edge)
     +star(-352,305+42*a,.85+.33*b,sun,edge);
   break;
 }

 }
 return v;
}
module.exports={compose};
