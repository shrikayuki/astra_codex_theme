'use strict';
const {ink,hairInk,violet,fine,deep,paper,hair,lilac,skin,milk,metal,tau,f,g,at,rot,op,mirror,both,p,wash,l,e,r,star,heart,puff,knot,bow,bead,tassel}=require('./draw.cjs');
const {tear,bounceMark,flick,question,keyboard,glass,berryFruit,shortcake,dango,donut,lemon,boba,bowl,cookie,sleepyStar,zzz,cloud,broom,duvet,bunny,book,wand}=require('./props.cjs');
const {packs,tracks}=require('./catalog.cjs');
const sin=t=>Math.sin(t*tau),cos=t=>Math.cos(t*tau),wave=t=>(1+cos(t))/2;
const loop=t=>t-Math.floor(t),clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
const local=(t,from,to)=>smooth((t-from)/(to-from));
const peak=(t,c,w)=>local(Math.abs(loop(t-c+.5)-.5),w,0);
const blinkAt=(t,c=.58,d=.061)=>peak(t,c,d);
const twoSides=fn=>fn(-1)+fn(1);
const seed=(t,i,n)=>loop(t+i/n);
const scaleIn=u=>Math.min(1,Math.sin(u*Math.PI)*2.3);
function defaults(t=0){
 const slow=sin(t),bounce=cos(t);
 return {x:0,y:0,lean:0,scale:.972,
   hx:4*slow,nod:9*bounce,roll:-2+3*slow,turn:0,fringe:7*slow,sway:12*slow,curl:7*bounce,tassel:7*sin(t-.14),hornLift:0,
   faceFx:'',face:'normal',blink:blinkAt(t,.545),wink:0,look:1.5*bounce,lookY:0,blush:.74,mouth:'smile',jaw:.96,
   fan:8*(1+slow),flow:16*sin(t-.1),flap:.26*slow,bank:0,stride:0,kick:0,footTilt:4*bounce,elbow:0,
   left:[-116,809+10*bounce,25],right:[116,809+10*bounce,-25],
   patX:0,patY:0,patAngle:0,patAlpha:0,front:'',overlay:'',behind:'',fx:''
 };
}
function glints(t,offset=0){
 return star(-501,305+48*sin(t),.32+.75*wave(t+.14),'#fff5bc','#bf80bc')
   +star(487,388-63*cos(t),.39+.55*wave(t+.57),paper,'#d67caf')
   +star(418,113+offset+24*sin(t+.34),.38+.69*wave(t+.35),'#ffde75','#bb789b');
}
function littleHearts(t,x,y,count=3,d=1){
 let str='';
 for(let i=0;i<count;i++){
    const u=seed(t,i,count),k=scaleIn(u);
    str+=heart(x+d*(Math.sin(u*4.3+i)*52+u*64),y-u*326,(1.07-.52*u)*k,d*(21*sin(u*.58)+i*2-6),
      i%2?'#fac5de':'#ff92b4','#d76399');
 }
 return str;
}
function speed(t,d=1){
 let fx='';
 for(let i=0;i<3;i++){
    const u=seed(t,i,3),k=scaleIn(u);
    fx+=at((-480-88*u)*d,565+i*198-39*u,l(`M${f(-52*k)} 0l${f(92*k)} -3`,'#bc8dde',11)
       +l(`M${f(-27*k)} 26l${f(61*k)} 2`,'#efd5ff',8),7*d,k);
 }
 return fx;
}
function trackDust(t,d){
 return [0,1,2].map(i=>{
   const u=seed(t,i,3);
   return at(d*(-314-229*u),1192-85*u*u,p('M-64 12Q-65-10-41-9Q-24-59 12-28Q51-32 50-3Q90 2 61 24Q-3 41-64 12Z',milk,violet,6),4*i,scaleIn(u)*(1.42-u*.7));
 }).join('');
}
function run(v,t,d,kind){
 const a=sin(t),b=cos(t),spring=a*a,tilt=d*(kind===1?5.2:6.1);
 Object.assign(v,{scale:.862,x:-d*58+b*11,y:-74*spring,lean:tilt,
   nod:16*cos(2*t-.1),roll:-d*3+a*4.6,turn:15*d,hx:9*d,
   look:d*7,lookY:-1,blink:blinkAt(t,.71),mouth:'open',jaw:.62+.38*spring,
   stride:105*b*d,walk:d,footTilt:12*b,kick:21*spring,flow:-d*(36+21*a),fan:45+spring*35,flap:.85*sin(2*t-.15),
   bank:.14*d,fringe:-d*11,sway:-d*16*b,tassel:d*(23+11*cos(2*t-.1)),
   left:[-141+d*46*b,839-d*63*b,26+d*26*b],right:[141+d*44*b,835+d*63*b,-23+d*28*b],
   fx:trackDust(t,d)+speed(t,d)});
}
function launch(v,t,strength=1){
 // Anticipation and soft landing bracket a free-flight parabola.
 const u=clamp((t-.074)/.792),h=4*u*(1-u),squish=peak(t,.97,.145);
 Object.assign(v,{scale:.876-.108*h,x:6*sin(t),y:-321*h*strength,lean:sin(t)*4.7,
  nod:40*squish-24*h,roll:-4+8*sin(t+.11),tassel:19*sin(t-.18),sway:-32*cos(t),flow:35*sin(t-.25),
  flare:h,flap:.99*sin(t-.065),fan:109*h,blink:0,kick:27*(1-h),footTilt:14*sin(t),stride:33*cos(t),fringe:-10*sin(t),elbow:-64*h,
  left:[-157-166*h,824-230*h,7-55*h,h>.38?'wave':'fist'],
  right:[160+165*h,832-248*h,-4+53*h,h>.38?'wave':'fist']});
 v.behind=twoSides(d=>at(344*d,1181+30*h,l('M-43 18Q-29-20-5 12M21-10l25-25','#bd8ade',13),d*9,.68+1.2*h))
    +e(0,1271,156+136*h,18,'#9973cb44');
 v.fx=twoSides(d=>star(d*(418+111*h),440+282*(1-h),.38+1.02*h,paper,'#c077b3')
    +puff(d*(426+132*h),848+137*sin(t),.52+.47*h,'#ffe190',sin(t)*37));
}
function momo(v,row,t){
 const a=sin(t),b=cos(t),m=wave(t),bop=wave(2*t);
 switch(row){
 case 0:{
   const press=wave(2*t),nuzzle=sin(t+.05);
   const happy=press>.51, eyes=peak(t,.25,.088);
   const cheek=press*.79+.21;
   Object.assign(v,{
     scale:.963,patAlpha:1,patX:8+29*nuzzle-12*cos(t),patY:-79+102*press+7*nuzzle,
     patAngle:5*cos(t-.04)+4*sin(2*t-.04),
     nod:-26+64*press,roll:-7.4-5.6*b-1.9*sin(2*t),hx:14*nuzzle,fringe:16*sin(2*t-.12),hornLift:1.65*a,
     sway:21*sin(2*t-.096),curl:13*sin(2*t-.08),tassel:11*sin(2*t-.115)-6*a,
     face:happy?'delight':eyes>.4?'calm':'normal',jaw:.69+.36*press,look:-6,lookY:-5,
     blink:1-smooth((.51-press)*3.2),blush:.74+.26*cheek,mouth:happy?'open':'cat',
     flap:.58*sin(2*t+.1),flow:21*sin(2*t-.15),fan:22*press,bank:-.12*b,footTilt:8*a,
     left:[-131+38*cheek+23*b,839-46*cheek+4*a,17+12*press],
     right:[141-29*cheek+24*b,837-39*cheek-7*a,-22-6*press],
     fx:heart(-47+23*a,39+16*b,1.02+.24*press,-12+13*a)
        +heart(438+12*a,86+60*press,.64+.41*m,16-11*b)
        +heart(-517+17*b,541+57*a,.62+.33*cheek,-19+6*a)
        +star(507,162+56*press,.33+.52*m,paper,'#bc7fc0')
        +op(peak(t,.01,.182)+peak(t,.51,.182),bounceMark(-193+19*a,103+20*press,-18,.82))
   });
   break;
 }
 case 1:run(v,t,1,0);v.face='eager';v.fx+=heart(511,306+60*a,.71+.18*b,17);break;
 case 2:{
  const flap=sin(t+.1);
  Object.assign(v,{x:63+4*b,y:-148-55*b,scale:.817,lean:-11-2*a,hx:-31,turn:-15,
    roll:8+5*a,look:-11,lookY:-1,face:'eager',mouth:'cat',blink:blinkAt(t,.33),
    right:[344,761-44*a,54,'wave'],left:[-426,780-87*a,-72,'wave'],elbow:-50,
    flap:1.34*flap,fan:87,flow:35-11*b,sway:19*b,tassel:-32+10*a,
    stride:-43,kick:22+a*19,footTilt:-20,bank:-.11,fx:speed(t,-1)+star(-512,810+81*b,.8+.4*a)+star(439,1050+62*a,.72)});
  break;
 }
 case 3:{
  v.face='eager';v.wink=b>-.18?1:0;v.mouth='open';v.jaw=.81+.24*a;
  v.left=[-101,824-15*b,15];v.right=[343+112*b,603+66*a,14+34*b,'wave'];
  v.elbow=-35;v.roll=4.5+a*5;v.hx=10*b;v.tassel=-12-10*a;
  v.fx=heart(481+49*b,367+52*a,.76+.31*m,13-18*b)+op(.52+m*.45,flick(495,509+43*b,36,.81))
    +star(-514,494+89*b,.77+.24*b,creamStar,'#c682bd');
  break;
 }
 case 4:
  launch(v,t);v.face=v.flare>.49?'delight':'normal';v.mouth='open';v.jaw=.52+.54*v.flare;
  v.fx+=heart(-108+27*a,58,.66+.39*v.flare,-12);break;
 case 5:{
  const rub=sin(2*t);
  v.face=b>.41?'cry':'squeeze';v.mouth=m>.68?'sad':'cry';v.blush=.9;v.tassel=13*rub;
  v.roll=-3+6*a;v.nod=21+21*cos(2*t);v.sway=23*rub;v.flap=-.42-.32*cos(2*t);
  v.left=[-199+41*rub,643+41*cos(2*t)+31*m,13+16*a,'small'];
  v.right=[185+41*rub,643-40*cos(2*t)+56*m,-16+15*b,'small'];v.elbow=-48;
  v.fx=twoSides(d=>{
   const u=loop(t*2+(d<0?.42:0));
   return tear(d*(277+157*u),581+263*u*u,scaleIn(u)*(.73+.21*u),-d*35)
     +tear(d*(264+216*u),548+70*u*u,.53*scaleIn(u),-d*54);
  });
  v.fx+=at(442,222+61*a,l('M-57-42C75-107 75-1-16-40Q-72-69-29-86Q13-109 37-62Q78 20-65-13Q-24-3-6 33','#76609b',11),-6*a);
  break;
 }
 case 6:{
   v.roll=-13+19*wave(t+.18);v.hx=-20*a;v.nod=-11+11*b;v.look=10;v.lookY=-6;
   v.face='curious';v.blink=blinkAt(t,.083);v.mouth=b>.37?'cat':'oh';
   v.right=[106+43*a,733+29*b,-17+9*a,'point'];v.left=[-160,878-18*b,29];
   v.tassel=4+15*b;v.fx=question(461+30*a,282-72*m,11+16*b,1+.17*a)+star(518,334-39*b,.53+.17*a);
   break;
 }
 case 7:{
   const key=sin(t*2+.125);
   v.face='focused';v.lookY=9;v.look=6*b;v.mouth=b>0?'cat':'smile';v.roll=3*b;v.nod=14+16*key;
   v.left=[-155-15*a,915+46*key,13,'small'];v.right=[158-18*b,916-47*key,-12,'small'];
   v.sway=12*key;v.fringe=12*a;v.flap=.82*key;v.tassel=8*a;v.elbow=-39;
   v.overlay=keyboard(0,1112+3*key,t);
   v.fx=at(371,845+27*a,l('M-46-43L-79-6-46 28M50-44L81-6 48 29M25-68L-13 43','#906bba',15),12,1+.18*b)
      +at(-340,875-38*b,l('M-32-18L0 15 30-18M47 18H98','#bf6eb0',13),-20,.86);
   break;
 }
 case 8:{
   const x=134+38*a,y=563+39*b;
   v.face='curious';v.roll=4*b;v.nod=28*b;v.look=9*a;v.lookY=7*b;v.wink=b>-.18?-1:0;
   v.right=[x+70,y+161,-13];v.left=[-147,837+23*b,19];v.mouth=m>.7?'open':'oh';
   v.front=glass(x,y,-23+4*a,1);v.fx=star(322+x*.82,402-71*m,.59+.59*m,yellow,violet)
     +op(peak(t,.02,.23),flick(-415,284+51*a,-23,.88));
   break;
 }
 }
}
const yellow='#ffdb87',creamStar='#fff1c7';

// Browser previews sample the same rig continuously. Native frames sample
// one evenly spaced cycle into the exact number of cells in each Codex row.
function pose(which,row,time){
 if(!Number.isFinite(time)||!packs[which]||!tracks[row])throw new RangeError('Unknown pose');
 const t=loop(time),v=defaults(t);
 if(which>=4)return require('./choreo.cjs').compose(9*(which-4)+row,t);
 if(which===3)require('./orbit.cjs').orbit(v,row,t,{run,launch,glints,blinkAt,peak,scaleIn});
 else [momo,sweet,dream][which](v,row,t);
 return standing(v,which,row,t);
}
function cell(which,row,col){
 const n=tracks[row].length-1;
 if(!Number.isInteger(col)||col<0||col>=n)throw new RangeError('Unknown frame');
 return pose(which,row,col/n);
}
module.exports={defaults,pose,cell};



function sweet(v,row,t){
 const a=sin(t),b=cos(t),m=wave(t);
 switch(row){
 case 0:{
  const bite=peak(t,.35,.315),chew=peak(t,.638,.237);
  const y=997-bite*156+7*b;
  v.nod=24*bite+9*cos(t*3);v.roll=6-14*bite-8*chew;v.tassel=14*a;
  v.lookY=8;v.look=4*a;v.mouth=bite>.51?'open':chew>.24?'cat':'smile';
  v.jaw=.54+.64*bite;v.face=chew>.19?'delight':'eager';v.blink=blinkAt(t,.397,.06);
  v.front=shortcake(-9+6*a,y,-4*b-4*bite,chew>.22);
  v.left=[-159,y+22,23,'small'];v.right=[152,y+16,-20,'small'];
  v.faceFx=op(chew,at(61,680,e(0,0,17,17,paper,'#cf93ac',3)+e(17,-5,11,12,creamStar)+e(34,7,7,7,paper)));
  v.fx=glints(t)+littleHearts(t,351,519,2);
  break;
 }
 case 1:{
  run(v,t,1,1);v.right=[288,862+59*b,29+8*a,'small'];
  v.front=dango(281,v.right[1],19+9*a);v.face='eager';v.mouth='oh';
  v.fx+=at(444,262+72*b,bounceMark(0,0,13,1.3),-13);
  break;
 }
 case 2:{
  run(v,t,-1,1);v.blink=0;v.face='delight';v.mouth='open';v.jaw=.62+.36*m;
  v.front=berryFruit(-36-20*a,891+17*cos(2*t),1.98,9*b);
  v.left=[-199-16*a,928+19*b,39,'small'];v.right=[139-18*a,922-25*b,-33,'small'];
  v.fx+=heart(-427,257-83*b,.91+.22*a,-13);
  break;
 }
 case 3:{
  const lift=peak(t,.04,.21),send=local(t,.16,.65)*(1-local(t,.72,.98));
  v.hx=-19+20*b;v.roll=-9+6*a;v.tassel=14*a;v.blink=0;
  v.wink=send>.3?1:0;v.face=lift>.58?'calm':'eager';v.mouth=send>.68?'cat':'pout';
  v.left=[-133+17*a,815-21*b,37];v.right=[46+221*send,693-65*send,-32+92*send,send>.22?'wave':'small'];
  v.blush=1;
  const u=clamp((t-.086)/.884);
  v.fx=heart(27+498*u,671-338*u*u,1.56*scaleIn(u),26*u-9)
    +heart(181+277*u,504-312*u,.68*scaleIn(u),17-8*b)
    +heart(-426-57*a,281+54*b,.57+.44*send,-19);
  break;
 }
 case 4:{
  launch(v,t,.62);
  const air=wave(t+.04),raised=peak(t,.071,.24),u=Math.sin(Math.PI*loop(t+.01));
  v.roll=5*a;v.nod=24*raised-15;v.lookY=-10;v.face=raised>.48?'delight':'eager';
  v.mouth='open';v.jaw=.61+.45*air;v.blink=blinkAt(t,.587);
  v.left=[-123-183*u,827-279*u,13-47*u,raised>.46?'small':'wave'];
  v.right=[126+153*u,827-288*u,-15+37*u,raised>.46?'small':'wave'];
  const sky=896-878*u**1.06,x=182*a;
  v.front=donut(x,sky,t*360,1.1);v.fx+=star(-334,268-70*b,.63+.44*air);
  break;
 }
 case 5:{
  const squeeze=peak(t,.476,.382),shake=sin(3*t);
  const y=912-141*peak(t,.18,.245)+55*squeeze;
  v.nod=16-22*squeeze;v.roll=6+12*shake*squeeze;v.hx=21*shake*squeeze;
  v.fringe=16*shake;v.tassel=17*shake;
  v.face=squeeze>.69?'squeeze':squeeze>.18?'dizzy':'plead';v.mouth=squeeze>.18?'sad':'oh';
  v.front=lemon(0,y,15*shake);v.left=[-114-25*squeeze,y,11,'small'];v.right=[111+23*squeeze,y+12,-18,'small'];
  v.fx=twoSides(d=>op(.16+.84*squeeze,
    at(471*d,428+38*d*shake,l('M-18-85L22-38 0-12 38 23',ink,22)+l('M-18-85L22-38 0-12 38 23',yellow,12),d*16,1.12)
    +tear(d*(364+70*squeeze),280+167*shake*d,.85,-d*52)));
  break;
 }
 case 6:{
  const sip=peak(t,.423,.36),finish=peak(t,.745,.19),straw=4*sin(3*t);
  v.nod=16*sip+straw;v.roll=-2-8*sip+6*finish;v.look=-7;v.lookY=6;
  v.hx=6*sip;v.blink=blinkAt(t,.263,.081);
  v.mouth=sip>.22?'pout':finish>.48?'cat':'oh';v.face=finish>.26?'delight':'normal';
  const y=931-60*sip+straw,x=5+21*a;
  v.front=boba(x,y,-6*a);v.left=[x-106,y+27,26,'small'];v.right=[x+110,y+10,-25,'small'];
  v.fx=littleHearts(t,415,466,2)+op(.52+.45*sip,bounceMark(-341,242,-42,.91));
  break;
 }
 case 7:{
  const y=969+9*b;
  v.face='focused';v.roll=-3+5*b;v.look=a*11;v.lookY=7;v.mouth='cat';v.tassel=12*a;
  v.front=bowl(-8,y,-4*b,t);
  v.left=[-193,y-22,17,'small'];v.right=[68+55*a+37*b,y-190+36*a,-9+24*b,'small'];
  v.fx=twoSides(d=>{
   const u=loop(t+(d<0?.5:0));
   return at(d*(129+173*u),938-544*u*(1-u),e(0,0,23,19,paper,toastOutline,5)+e(34,-27,11,13,creamStar,toastOutline,4),d*29,scaleIn(u));
  })+glints(t);
  break;
 }
 case 8:{
  const bite=peak(t,.362,.261),yay=peak(t,.68,.27);
  const y=879-161*bite+42*yay,x=42*b;
  v.nod=13+20*bite;v.roll=3-9*a;v.face=yay>.38?'delight':'eager';v.mouth=bite>.52?'open':yay>.39?'cat':'smile';
  v.lookY=7;v.look=x*.19;v.blush=.87;
  v.front=cookie(x,y,14*b,t>.49&&t<.88?2:t>.328&&t<.928?1:0);
  v.left=[x-107,y+21,21,'small'];v.right=[x+109,y+40,-25,'small'];
  v.fx=glints(t)+op(yay,heart(331,347+63*a,1.12+yay*.27,17));
  const crumbs=loop(t-.35);
  if(crumbs<.48)v.overlay=twoSides(d=>at(d*(65+146*crumbs),683+799*crumbs**2,e(0,0,16,8,'#efa069',toastOutline,5)+e(25,-35,8,7,'#985670'),45*d,scaleIn(crumbs*2)));
  break;
 }
 }
}
const toastOutline='#a76986';


function dream(v,row,t){
 const a=sin(t),b=cos(t),m=wave(t);
 switch(row){
 case 0:{
  const breath=sin(t-.08),doze=peak(t,.34,.15),x=-4+22*a,y=975-33*breath;
  v.roll=-6-9*m+11*doze;v.hx=-14+17*b;v.nod=29+23*b+39*doze;
  v.flap=-.39+.38*breath;v.tassel=5*a;v.sway=-18*breath;v.fan=9+8*a;
  v.face=doze>.84?'drowsy':'sleep';v.mouth=breath>.16?'oh':'sleep';v.blush=.73;
  v.front=sleepyStar(x,y,-7+7*a);
  v.left=[x-138,y-39,43];v.right=[x+139,y-71,-46];
  v.fx=[0,1,2].map(i=>{
    const u=seed(t+.19,i,3);
    return zzz(350+158*u+32*sin(u),444-371*u,scaleIn(u)*(.54+.54*u),8+u*19);
  }).join('')+star(-513,357+78*a,.69+.31*m,creamStar,'#aa7cbd');
  break;
 }
 case 1:{
  v.scale=.84;v.x=-22+34*b;v.y=-109+63*a;v.lean=4+4*b;
  v.face=b>.72?'delight':'eager';v.mouth='open';v.jaw=.62+.38*m;v.look=7;v.roll=-4+5*a;v.tassel=18+15*a;
  v.left=[-160,856-29*b,21];v.right=[334,563-72*a,39+32*a,'wave'];
  v.fan=73;v.flap=.81*sin(2*t);v.flow=-36+21*b;
  v.overlay=cloud(-29+17*b,1171+29*a,7*b);v.fx=speed(t)+glints(t);
  break;
 }
 case 2:{
  const sway=cos(t+.07);
  Object.assign(v,{x:63-19*b,y:-143+47*a,scale:.797,lean:-9+3*sway,
   roll:4-8*sway,turn:-14,look:-8,lookY:1,face:'eager',mouth:'cat',wink:m>.83?-1:0,
   left:[-211,993-24*a,-16,'small'],right:[-39,983+11*a,24,'small'],flow:42+5*a,fan:109,
   stride:-37,footTilt:-17,flap:.88*cos(2*t),tassel:-27+9*b,elbow:31,
   front:broom(-49,1022+13*a,9*sin(t+.117)),fx:speed(t,-1)+star(-498,784+98*a,.96+.31*b,creamStar,violet)});
  v.fx+=littleHearts(t,315,612,2);
  break;
 }
 case 3:{
  const yawn=peak(t,.465,.399),pat=peak(t,.5,.332);
  v.nod=32-75*yawn;v.roll=3+14*yawn;v.flap=-.55+.84*yawn;v.tassel=7*a-12*yawn;
  v.face=yawn>.35?'sleep':'drowsy';v.mouth=yawn>.3?'open':'sleep';v.jaw=.26+.98*yawn;
  v.left=[-134+84*yawn,851-173*yawn,14+12*yawn,'small'];v.right=[148+127*pat,852-313*pat,-25+62*pat,pat>.33?'wave':'small'];
  v.fx=zzz(-437+52*a,305-87*yawn,.73+.34*yawn,-13-18*b)+op(yawn,bounceMark(373,291,24,1.13));
  break;
 }
 case 4:{
  launch(v,t,.95);const wake=peak(t,.47,.386);
  v.face=wake>.44?'shocked':wake>.05?'dizzy':'sleep';v.mouth=wake>.1?'oh':'sleep';
  v.nod-=wake*46;v.sway=-21-32*wake;v.flap=1.04*wake;v.bank=.12*a;
  v.fx+=op(wake,twoSides(d=>flick(d*362,151+37*b,d*26,1.16)));
  v.fx+=op(1-wake,zzz(315,340-78*m,.7,13));
  break;
 }
 case 5:{
  const hide=wave(t+.5),y=1079-234*hide;
  v.scale=.916;v.y=-25;v.roll=-7+7*b;v.hx=-22*a;v.nod=96*hide+11*sin(3*t);
  v.face=hide>.67?'squeeze':'plead';v.mouth='sad';v.blush=.93;v.tassel=-11*b;
  v.left=[-257,y-212,-7,'small'];v.right=[231,y-217,6,'small'];
  v.front=duvet(0,y,-3*a);
  v.fx=twoSides(d=>op(.44+.55*hide,at(471*d,346-32*d*sin(3*t),l('M-28-68Q-51-41-23-18Q7 11-22 32M8-85Q-13-57 16-33Q43-10 23 16','#9771c2',10),d*9,1.15)));
  break;
 }
 case 6:{
  const snuggle=wave(t+.12),x=22-107*snuggle,y=978-61*snuggle;
  v.face=snuggle>.52?'delight':'eager';v.mouth=snuggle>.52?'cat':'smile';v.blink=blinkAt(t,.913,.072);
  v.roll=6+12*snuggle;v.nod=9+39*snuggle;v.tassel=-10*snuggle+6*b;v.look=-7;v.lookY=6;v.blush=.86+.14*snuggle;
  v.front=bunny(x,y,5-13*snuggle,11+6*a);v.left=[x-110,y+46,33,'small'];v.right=[x+119,y+62,-39,'small'];
  v.fx=littleHearts(t,361,510,3)+heart(-454,301+79*b,.63+.37*snuggle,-19+11*b);
  break;
 }
 case 7:{
  const read=sin(t-.133),y=1018+19*b;
  v.face='normal';v.look=12*read;v.lookY=8;v.blink=blinkAt(t,.805);v.nod=19+10*b;v.roll=-3+7*read;
  v.mouth=read>.29?'oh':'smile';v.front=book(0,y,4*read,t);
  v.left=[-226,y-35-13*read,13,'small'];v.right=[228,y-45+14*read,-13,'small'];
  v.fx=twoSides(d=>{
   const u=loop(t+(d<0?.42:0));
   return star(d*(131+172*u),876-446*u,scaleIn(u)*.92,'#fff3a5','#cb83a3')
    +star(d*(233+116*u),936-374*u,scaleIn(u)*.52,paper,violet);
  });
  break;
 }
 case 8:{
  const magic=wave(t+.16),rise=sin(t-.18),x=264+33*rise,y=785-119*magic,angle=18+23*a;
  v.roll=3-13*magic;v.nod=-11*magic;v.tassel=11*b;v.hx=-22*a;
  v.face='eager';v.wink=magic>.68?-1:0;v.mouth=magic>.59?'open':'smile';v.look=7;v.lookY=-6;
  v.left=[-126,806+29*b,21];v.right=[x,y,angle*.73,'small'];v.front=wand(x,y,angle);
  v.fx=[0,1,2,3].map(i=>{
    const u=seed(t,i,4),j=scaleIn(u);
    return star(451-957*u,318-201*sin(u/2)+36*sin(u*2),
       j*(i%2?.77:1),i%2?'#ffebff':'#fff38a','#c27eac');
  }).join('')+op(magic,puff(-466,267+68*b,.85+magic*.46,yellow,9+32*a));
  break;
 }
 }
}

// Props from the desk set use a 780-unit seated head. Re-anchor them to
// the standing captain's shoulder line, while the feet keep their own stride.
function standing(old,which,row,t){
 const id=9*which+row, a=sin(t),b=cos(t),q=sin(2*t),m=wave(t);
 const route=old.walk?1:row===2?2:row===4?4:0;
 const v=require('./choreo.cjs').compose(route,t);
 const suit={delight:'joy',happy:'joy',calm:'sleep',laugh:'joy',focused:'thinking',sleep:'sleep',
   squeeze:'squish',ouch:'squish',plead:'worry',cry:'worry',drowsy:'sleep',shocked:'worry',dizzy:'squish'};
 const mouth={oh:'o',smile:'closed',cat:'shy',sad:'pout',cry:'open'};
 let factor=.795,y0=-44;
 if(id===19){factor=.88;y0=0}
 if(id===20){factor=.926;y0=-77}
 if(id===23){factor=1.02;y0=99}
 if(id===28){factor=.91;y0=96}
 if(id===32){factor=.814;y0=-21}
 const remap=art=>art?at(0,y0,art,0,factor):'';
 const hand=([x,y,angle,shape])=>[x*factor,y0+y*factor,angle,shape];
 Object.assign(v,{x:old.x,y:old.y-12,scale:Math.min(.955,old.scale),lean:old.lean+1.1*a,hx:old.hx*.78,nod:old.nod*.72,
   roll:old.roll*.87,turn:old.turn,fringe:old.fringe*.78,tassel:old.tassel*.84,sway:old.sway*.98+old.flow*.2,
   mouth:mouth[old.mouth]||old.mouth,mood:suit[old.face]||'soft',blink:old.blink,wink:old.wink,
   blush:old.blush,gazeX:old.look*.8,gazeY:old.lookY*.71,jaw:old.jaw,flap:old.flap,bank:old.bank,fan:old.fan*.59,
   left:hand(old.left),right:hand(old.right),prop:'',faceGlass:remap(old.faceFx),held:remap(old.front),
   behind:old.behind,overlay:remap(old.overlay),fx:old.fx});
 if(old.walk===-1){
   v.lleg[0]*=-1;v.rleg[0]*=-1;v.lleg[2]*=-1;v.rleg[2]*=-1;
   [v.lleg,v.rleg]=[v.rleg,v.lleg];v.lleg[3]*=-1;v.rleg[3]*=-1;
 }
 if(id===0){
   Object.assign(v,{patX:old.patX+49,patY:old.patY*.72-98,patAngle:old.patAngle,patAlpha:1,scale:.923,
      left:[-101+18*a,642+18*q,19],right:[104-11*b,641+16*q,-16]});
   v.rleg=[120,1104+11*q,-17,48,998];
 }
 if(id===1){v.left=[-191+125*b,712+67*b,-21+51*b];v.right=[175-105*b,701-61*b,17+50*b]}
 if(id===3){v.lleg=[-129,1102+51*a,30,-48,996]}
 if(id===4){v.y=-26-215*old.flare;v.scale=.89-.082*old.flare}
 if(id===5){v.fx=at(0,-32,old.fx,0,.89);v.mouth='pout'}
 if(id===7){v.left[1]-=19;v.right[1]-=18}
 if(id===8){v.held=at(0,-24,old.front,0,.78);v.left=[-174,773+15*b,-139]}
 if(id===9||id===18||id===24){v.lleg=[-124,1115+34*a,26,-61,1021];v.lean+=2*b}
 if(id===12){v.rleg=[139,1098+32*a,-21,62,1037]}
 if(id===13){v.y=-24-184*old.flare;v.scale=.886-.097*old.flare}
 if(id===19){v.overlay=at(0,94,old.overlay,0,.952);v.rleg[1]-=99;v.lleg[1]-=95;v.y-=15}
 if(id===20){v.lleg[1]-=63;v.rleg[1]-=61}
 if(id===22){v.y=-19-213*old.flare;v.scale=.895-.09*old.flare}
 if(id===23){
   v.nod=67+94*wave(t+.5);v.scale=.876;
   v.held=at(0,164,old.front,0,.852);v.right[1]+=-34;v.left[1]+=-32;v.right[0]*=.82;v.left[0]*=.82;
   v.lleg[1]-=51;v.rleg[1]-=51;
 }
 if(id===27){
   v.faceGlass=at(0,1,old.faceFx,0,.746);
   v.left=[-235-16*b,454+20*q,-18];v.right=[235+16*b,463-22*q,17];
   v.rleg=[86,1176+26*q,8+8*b,67,1045];v.lleg=[-67,1176-26*q,4+9*a,-69,1043];
 }
 if(id===28){
   v.y=-89+28*b;v.left=[-289,616-28*b,-51,'wave'];v.right=[300,503+63*a,39,'wave'];
   v.held=at(0,105,old.overlay,0,.942);v.overlay='';
   v.lleg=[-128,1194+12*b,5,-91,1021];v.rleg=[118,1194-11*a,5,128,1014];
 }
 if(id===30){v.rleg=[139,1121+29*b,-17,65,1047]}
 if(id===31){v.y=-22-230*old.flare;v.scale=.882-.08*old.flare}
 if(id===32){v.mouth='o'}
 if(id===34){v.lleg=[-88,1196,9,-66,1035];v.rleg=[86,1197,-9,61,1051]}
 if(id===35){v.fx=at(-22,9,old.fx,0,.92);v.gazeY=-5}
 return v;
}
