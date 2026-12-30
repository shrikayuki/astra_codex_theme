'use strict';
const {p,wash,l,at,e,r,f,g,op,rot,both,mirror,star,heart,puff,knot,bead}=require('./draw.cjs');
const {head}=require('./portrait.cjs');
const {legs,sleeve,coat,jacket,glove}=require('./costume.cjs');
const {glass,keyboard,tear,zzz,question}=require('./props.cjs');
const {pat}=require('./body.cjs');
const ink='#422953',ice='url(#qxIce)',silk='url(#qxSilk)',gold='url(#qxGold)',sky='#9373bd';
const palette=[
 ['Silk',['#d1aff8','#fffaff','#eadeff','#b894ea','#fbc0de'],.24],
 ['Ice',['#a975ca','#f1d7ff','#fffaff','#eddfff','#fff8ff','#c79ce6'],.82],
 ['Horn',['#9972ba','#d6abe6','#fffbff','#e6c3ea','#b588ca','#eed6f6'],1,.27],
 ['Skin',['#ffc8e2','#fff1ef','#fff7f5','#ffebe8'],.04],
 ['Liner',['#33152d','#501a47','#622066'],.3],
 ['Iris',['#291748','#522379','#a34bd7','#f2a1eb'],.12],
 ['Blue',['#322248','#503567','#271e45','#4d3771'],.4],
 ['Boot',['#251f47','#5a4179','#2c1c43','#715797'],.76],
 ['Frost',['#ecdaff','#fffaff','#dfd8f8','#ae97da'],.87],
 ['Cape',['#342051','#724d99','#a580d6'],.32],
 ['Pleats',['#30204a','#68468b','#37234f','#7a59ae'],.74],
 ['Sock',['#d6ace7','#fff8ff','#f1e6ff','#b39bdd'],1,.15],
 ['Gold',['#af7061','#ffe1a3','#fff5dd','#e7b585','#fff1c5'],.72],
 ['Tails',['#8159b7','#d2aff6','#f3e0ff','#bc8cec','#ffb4d9'],.28],
 ['Ringlet',['#b689db','#ead8ff','#fff3ff','#ffc3e0','#ffe6d7'],.27],
 ['Wing',['#9966d4','#eacaff','#c690e2'],.45],
 ['Love',['#ff98ce','#ff547e','#c6376b'],.56]
];
const gradients=palette.map(([name,cols,x2,y2=1])=>`<linearGradient id="qx${name}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cols.map((c,j)=>`<stop offset="${f(j/(cols.length-1))}" stop-color="${c}"/>`).join('')}</linearGradient>`).join('');
function hair(v){
 const s=v.sway;
 const swept=p(`M-61 179Q42 ${33+v.nod} 168 ${45+v.nod}C305 30 370 174 305 250Q352 329 283 422Q-55 377-61 179Z`,silk,ink,6)
  +wash('M29 159Q119 17 251 78Q164 41 91 151Q162 70 249 97Q287 110 308 160Q206 92 97 242Z','#dec1fc')
  +l('M98 148Q151 40 267 77Q370 110 323 218M301 185Q295 68 164 103Q300 101 296 311',sky,4)
  +l('M80 100Q133 40 198 57M186 66l23-2','#fff',8);
 function lock(d){
  const a=s*d,t=1.7*a,dip=v.dip;
  const shape=`M-118 168C-325 152-282 427-328 548C-360 640 ${-379+a} 686 ${-432+t} ${705+dip}Q${-496+t} ${731+dip} ${-440+t} ${768+dip}C${-517+t} ${863+dip} ${-479+t} 976 ${-380+t} ${942+dip}C${-459+t} ${1053+dip} ${-266+t} 1134 ${-206+t} ${1038+dip}Q${-310+a} 1061 ${-262+a} 955Q${-241+a} 869-112 707L-51 257Z`;
  return p(shape,'url(#qxTails)',ink,7)
   +wash(`M-287 436Q-301 650 ${-397+t} ${746+dip}Q${-445+t} 809 ${-397+t} 845Q${-405+t} 784 ${-314+t} 748Q-223 684-287 436Z`,'#ffefffa3')
   +wash(`M${-365+t} 774Q${-438+t} 912 ${-480+t} 871Q${-463+t} 964 ${-323+t} 865Q${-432+t} 937 ${-496+t} 915Q${-392+t} 889 ${-365+t} 774Z`,'#9164bf93')
   +l(`M-255 330C-357 491-241 654 ${-410+t} 757Q${-536+t} 872 ${-427+t} 920M-253 468C-258 680 ${-329+t} 633 ${-417+t} 726C${-541+t} 791 ${-396+t} 832 ${-309+t} 742M${-410+t} 938C${-571+t} 967 ${-291+t} 1131 ${-265+t} 1011`,sky,4)
   +l(`M-299 500Q-323 651 ${-379+t} 688M${-432+t} 804Q${-462+t} 859 ${-430+t} 887M${-361+t} 1004Q${-360+t} 1051 ${-297+t} 1053`,'#fff6ff',9);
 }
 return swept+lock(-1)+mirror(lock(1));
}
function wing(v,d){
 const flap=v.flap+d*v.bank;
 const shape=p('M-150 688Q-217 649-310 536C-371 552-432 618-462 710Q-401 636-374 719Q-316 657-292 729Q-213 658-183 739Z','url(#qxWing)',ink,7)
   +wash('M-292 572Q-367 587-435 678Q-372 650-370 699Q-345 620-292 572M-287 573Q-288 644-281 703L-249 690Q-295 661-287 573','#a879e4')
   +p('M-163 661Q-232 634-300 533Q-329 511-313 549Q-412 566-461 704Q-371 578-314 570Q-375 648-374 718Q-350 617-304 573Q-273 627-292 721Q-248 644-290 579Q-241 656-164 679Z',ice,ink,5)
   +l('M-313 539Q-239 634-196 649','#fff',6);
 return rot(5+flap*20,-162,667,shape);
}
function tail(v){
 // Sweep a tapering band along two cubic curves. The turning point and the
 // tip lag the hip independently, and the scales follow the normal vector.
 const end=[502+44*v.tail,905+82*v.tailY];
 const joint=[365+v.sway*.8,1004+28*v.tailY];
 const points=[];
 function segment(A,B,C,D,part){
  for(let n=part?1:0;n<=12;n++){
   const t=n/12,u=1-t;
   const [x,y]=[0,1].map(j=>A[j]*u**3+B[j]*3*t*u*u+C[j]*3*t*t*u+D[j]*t**3);
   const [dx,dy]=[0,1].map(j=>3*(B[j]-A[j])*u*u+6*(C[j]-B[j])*u*t+3*(D[j]-C[j])*t*t);
   const size=(45-1.5*(part*12+n))/Math.hypot(dx,dy);
   points.push((a=0)=>f(x-dy*size*a)+' '+f(y+dx*size*a));
  }
 }
 segment([76,880],[185,1118+v.dip],[joint[0]-24,1150+v.dip],joint,0);
 segment(joint,[joint[0]+17,joint[1]-111],[end[0]-46,end[1]-54],end,1);
 const side=a=>points.map(x=>x(a));
 const band=(a,b)=>'M'+side(a).join('L')+'L'+side(b).reverse().join('L')+'Z';
 let scales='';
 for(let i=3;i<24;i+=2){
   scales+=l('M'+points[i](-.94)+'Q'+points[i+1](0)+' '+points[i](.95),'#795899',3.4);
   scales+=l('M'+points[i](-.73)+'Q'+points[i](-.23)+' '+points[i+1](.31),'#fbe4ff',2.3);
 }
 return p(band(-1,1),'url(#qxTails)',ink,6.3)+wash(band(.28,.92),'#7d44bb44')
   +wash(band(-.69,-.29),'#f8ecffa8')+scales
   +l('M'+side(-.52).slice(4,22).join('L'),'#fff1ff8f',4)
   +star(...end,1.09,gold,ink)+star(...end,.64,'#fff9d8','none');
}
function ringlets(v){
 const strand=(d)=>{
  const s=v.sway*d*1.02,dy=v.dip*.56;
  return p(`M-216 268C-357 323-246 421 ${-384+s} 529Q${-456+s} 572 ${-465+s} 473Q${-482+s} 638 ${-314+s} 566Q-250 535-215 392Z`,silk,'#71518d',4.6)
   +wash(`M-259 335C-326 518 ${-443+s} 600 ${-465+s} 474Q${-415+s} 621 ${-312+s} 515Z`,'#ddb0f289')
   +l(`M-274 431Q${-362+s} 617 ${-454+s} 533M-322 421Q${-277+s} 458 ${-341+s} 509`,'#aa7ccd',3)
   +l(`M-302 411Q${-371+s} 534 ${-405+s} 526`,'#fffffe',6)
   +p(`M-271 780C${-494+s} 817 ${-463+s} 1053 ${-369+s} ${1097+dy}C${-343+s} ${1114+dy} ${-359+s} ${1171+dy} ${-403+s} ${1138+dy}C${-334+s} ${1243+dy} ${-191+s} ${1068+dy} ${-193+s} 1059C${-142+s} 1135 ${-219+s} 1130 ${-130+s} 1124Q${-152+s} 1122 ${-93+s} 1081L-231 835Z`,'url(#qxRinglet)','#765481',5.3)
   +wash(`M${-397+s} 931Q${-411+s} 1012 ${-346+s} ${1094+dy}Q${-311+s} ${1159+dy} ${-374+s} ${1154+dy}Q${-296+s} ${1174+dy} ${-269+s} 1044Z`,'#ffd8ea')
   +l(`M${-361+s} 957C${-376+s} 1057 ${-242+s} ${1112+dy} ${-344+s} ${1167+dy}M${-217+s} 1014Q${-151+s} 1113 ${-122+s} 1086`,'#ac73bd',3.6)
   +l(`M${-385+s} 974Q${-381+s} ${1046+dy} ${-344+s} ${1075+dy}M${-324+s} ${1119+dy}q1 17-10 25`,'#fff0f9',6.5);
 };
 return strand(-1)+mirror(strand(1));
}
function quota(x,y,angle,k){
 return at(x,y,r(-68,-86,136,172,12,'#272236','#2c183a',8)
  +r(-60,-79,120,155,8,'#483958','#ffcdec',4)
  +p('M-57-72H47L-57 25Z','#ffffff1c','none',0)+star(0,-22,.57,'#fff7e9','#c9b3fc')
  +r(-43,28,86,16,6,'#473759','#1e1834',4)+r(-41,29,82*k,13,5,'#80ffd8','none',0)
  +l('M-40 57H-17M-7 57H16','#ddceff',4),angle,1);
}
function effects(v){
 switch(v.prop){
   case 'pass':return quota(v.right[0]+21,v.right[1]-64,13+v.fringe*.34,1);
   case 'heart':return at(0,703+v.beat*12,heart(0,0,3.55,0,'url(#qxLove)','#9e325f')+star(72,-61,.73,'#fff','none'),-3+v.beat*5);
   case 'snack':return quota(5,559+v.nod+v.bite*143,3+v.beat*7,.19+v.bite*.81);
   case 'keyboard':return keyboard(0,784+4*v.beat,v.u);
   case 'scope':return glass(v.right[0]-56,v.right[1]-145,-18+6*v.beat,.84);
   case 'spell':return at(0,804,
      e(0,0,317,64,'#d9c3ff65','#fcecff',7)+e(0,0,285,46,'none','#f7c7fc',6)
       +e(0,0,198,31,'#fff6c751','#fffdfa',5)
       +star(v.beat*210,54,.7,'#ffdf9a','white'),v.beat*4);
   case 'edge':return rot(-v.lean,-264,612,r(-272,104,20,1052,10,'#d6b6fc','#7964c8',4)+r(-268,109,6,1042,3,'#fffeff','none',0));
   default:return '';
 }
}
function drawCaptain(v){
 const h=head(v),L=sleeve(v,-1,v.left),R=sleeve(v,1,v.right);
 const upper=L.upper+R.upper+jacket(v)+L.cap+R.cap;
 const arms=L.fore+R.fore;
 const palms=glove(-1,v.left)+glove(1,v.right);
 const prop=effects(v)+(v.held||'');
 const figure=hair(v)+ringlets(v)+coat(v)+tail(v)+wing(v,-1)+mirror(wing(v,1))+legs(v)+upper
  +h+arms+prop+palms+(v.patAlpha?pat(v):'')+v.overlay;
 return v.behind+g(`translate(${f(v.x)} ${f(1280+v.y)}) scale(${f(v.scale)}) rotate(${f(v.lean)} 0 -570) translate(0 -1280)`,figure)+v.fx;
}
module.exports={gradients,drawCaptain};
