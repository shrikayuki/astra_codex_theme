'use strict';
const {p,wash,l,at,f,g,rot,e,both,mirror,star,bead}=require('./draw.cjs');
const ink='#362348',ivory='#fffaff',shade='#9871c0',deep='#513869',pink='#bf477d';
const gold='url(#qxGold)',wool='url(#qxBlue)',gloss='url(#qxBoot)',trim='url(#qxFrost)',silk='url(#qxSilk)';
const gem=(x,y,k=1)=>at(x,y,p('M0-29L25 0 0 31-25 0Z',gold,ink,4)+p('M0-21L17 0 0 21-17 0Z','#8848dd',deep,2)
 +wash('M0-21L-17 0 0-2 17 0Z','#eeb5ff')+wash('M-17 0L0-2V21Z','#c08cff')+star(3,-4,.14,ivory,'none'),0,k);
function laurel(x,y,k,a){
 let leaves=l('M0 0Q-18-39-2-85','#f0c9ad',4.5);
 for(let i=0;i<4;i++){
   leaves+=at(-6,-i*16-15,both(p('M-2 3Q-20 1-21-18Q-7-14-2 3Z',gold,'#77506b',1.5)),-.4*i,1-.09*i);
 }
 return at(x,y,leaves,a,k);
}
function coat(v){
 let side=(s)=>{
   let a=s*v.sway*1.31,b=v.fan;
   return p(`M-21 594L-159 571Q-217 693-287 766Q-341 916 ${-426+a-b} 982Q${-399+a} 1025 ${-313+a} 1071L${-271+a} 1156Q-230 1071-114 1129L0 1200L10 753Z`,'url(#qxCape)',ink,7)
    +wash(`M-167 610Q-106 906-235 996Q-270 1091-204 1080Q-100 1008-167 610M-150 718Q-195 920-74 1122Q-123 880-150 718Z`,'#694d9b')
    +p(`M-154 587Q-234 828 ${-426+a-b} 982Q${-451+a-b} 991 ${-369+a-b} 1025Q${-267+a} 1065 ${-271+a} 1156Q${-232+a} 1122 ${-257+a} 1046Q${-263+a} 1007 ${-294+a} 973Q-123 878-154 587Z`,trim,deep,6)
    +l(`M-169 639Q-234 870 ${-402+a-b} 981Q${-252+a} 1038 ${-276+a} 1117`,pink,5)
    +l(`M-196 760Q-217 895 ${-365+a-b} 979Q${-282+a} 1018 ${-272+a} 1065`,'#e4b077',6)
    +laurel(-341+a-b,974,.97,40)+star(-300+a-b,991,.39,gold,deep)
    +at(-335+a-b,970,l('M-15-7Q34-25 49-76Q46-41 65-54Q78-69 54-59M17-37Q15-55 2-44Q7-32 17-37M-13-3Q-37 11-35-16Q-22-34-32-8','#b57e92',3.2),6)
    +l(`M-157 627Q-157 813 ${-294+a} 970Q-216 925-173 803`,'#fffcffbb',6.1);
 };
 return side(-1)+mirror(side(1));
}
function jacket(v){
 const belt=p('M-105 752Q0 777 106 752L115 790Q0 816-115 791Z',wool,ink,7)
   +l('M-110 784Q-21 809 105 781',gold,5)+p('M-26 763L27 761 28 797-26 797Z',gold,ink,4)
   +p('M-14 771H23V788H-14Z',wool,ink,2);
 const collar=p('M-89 507L-14 552-4 594-96 578Z',wool,ink,6)+l('M-88 523L-26 557-16 587',pink,6)+laurel(-28,572,.63,-43);
 const body=p('M-80 527L-162 574Q-119 661-93 767L-113 799H111L95 759Q116 668 159 572L73 526Z',wool,ink,7)
  +both(l('M-91 574L-56 631-92 744',pink,6)
    +l('M-81 573L-49 638-78 739','#dfaed1',3)+laurel(-98,675,.8,-15)
    +at(-39,689,e(0,0,12,12,gold,ink,4)+star(0,0,.16,ivory,'none'))
    +at(-43,730,e(0,0,12,12,gold,ink,4)+star(0,0,.16,ivory,'none')))
  +l('M0 615V765','#2b1e52',6)+both(collar)
  +l('M2 592Q62 718 144 616M2 592Q65 668 137 616','#724875',14)
  +l('M2 592Q62 718 144 616M2 592Q65 668 137 616',gold,9)
  +gem(0,591,1.21)+belt;
 const rip=8*v.flap;
 const skirt=p(`M-104 771Q-178 824-205 ${876+rip}Q-141 955 2 930Q140 953 208 ${881-rip}Q177 830 106 772Z`,'url(#qxPleats)',ink,8)
  +both(wash('M-77 797L-123 915-96 916-63 796ZM-23 792L-43 925-12 927Z','#453061')
    +l('M-105 790L-169 898M-63 796L-90 919M-18 792L-11 925',shade,4))
  +l(`M-188 ${866+rip}Q-82 913 1 901Q127 917 193 ${866-rip}`,'#d9b3fb',9)
  +l(`M-198 ${878+rip}Q-86 926 0 917Q127 929 194 ${878-rip}`,'#d4a7e9',4)
  +both(p('M-76 789L-111 779-167 902-112 917Z',wool,ink,5)
    +l('M-88 793L-131 910',pink,5)+laurel(-142,895,1,25));
 return skirt+body;
}
function boot(){
 return p('M-54-84Q-6-100 56-85L48 19C65 85-3 86-62 72C-92 54-69 21-46 1Z',gloss,ink,7)
  +p('M-62-97L-6-73 68-96 57-42 0-27-59-49Z',silk,deep,5.4)
  +l('M-59-49L0-31 56-44M-60-86L-2-66 61-85M-2-48V24',gold,5.6)
  +l('M-50-25L-39 1M40-27L34 13','#836095',4)
  +star(0,-61,.56,gold,ink)+star(0,-61,.28,ivory,'none')
  +laurel(-17,3,.51,-31)+laurel(17,1,.53,23)
  +p('M-72 48Q-37 70 50 50L46 70Q-6 90-70 69Z',gold,ink,5.6)
  +wash('M-58 35Q-40 0 3 20Q-39 17-58 35','#c496ec')
  +l('M-38 23l-11 6M-18 20l-6 1',ivory,4);
}
function legs(v){
 const one=(s)=>{
   const leg=s<0?v.lleg:v.rleg;
   const x=-s*leg[0],y=leg[1],a=-s*leg[2];
   const kneeX=-s*leg[3],kneeY=leg[4];
   const thigh=p(`M-112 829Q-129 899 ${kneeX-55} ${kneeY+8}Q${x-42} ${y-73} ${x-51} ${y+9}L${x+43} ${y+9}Q${x+42} ${y-83} ${kneeX+54} ${kneeY+14}L-7 843Z`,'url(#qxSock)',ink,6.4)
    +l(`M-121 938Q-67 949-9 935M${kneeX-36} ${kneeY-34}L${kneeX-25} ${kneeY+15}`,ivory,8);
   return thigh+at(x,y,boot(),a,.94);
 };
 return v.rleg[1]<v.lleg[1]?one(-1)+mirror(one(1)):mirror(one(1))+one(-1);
}
function epaulette(x,y,a){
 return at(x,y,Array.from({length:7},(_,i)=>at(i*17-51,6-5*Math.cos(i),p('M-6-1L-9 46Q0 56 10 45L7-1Z',gold,'#704357',3.4)
   +l('M-1 6V40','#fff3cc',3),4-i*1.6)).join('')
  +p('M-67-4Q-26-34 61-7L68 10Q22-7-65 12Z',gold,ink,6)+l('M-45-7L6-10',ivory,4),a,.88);
}
// Raised forearms have the palm facing the user. Other gestures close
// around a prop. The elbow bends with the wrist instead of changing length.
function sleeve(v,d,hand){
 const sx=129*d,sy=596;
 const [x,y]=hand;
 const direct=Math.hypot(x-sx,y-sy);
 const bend=Math.min(155,Math.sqrt(Math.max(0,165**2-direct**2/4)));
 const ex=(x+sx)/2+d*bend*(.72-.24*(y-sy)/294),ey=(y+sy)/2+bend*(y>sy?.41:.93)+10;
 const a=Math.atan2(y-ey,x-ex)*180/Math.PI-90,h=Math.hypot(y-ey,x-ex);
 const upper=p(`M${sx-42} ${sy} Q${ex-84} ${ey-62} ${ex-52} ${ey+19} Q${ex} ${ey+76} ${ex+54} ${ey+22}Q${ex+72} ${ey-28} ${sx+51} ${sy-16}Q${sx-14} ${sy-64} ${sx-42} ${sy}Z`,silk,deep,6);
 const arm=at(ex,ey,p(`M-50-13C-59 30-62 ${h*.6}-67 ${h-31}Q0 ${h-1} 65 ${h-31}Q56 7 49-9Q-5-41-50-13Z`,gloss,ink,6)
   +l(`M-35-9L-40 ${h*.63}M29 17L39 ${h*.6}`,'#aa7ac4',3)
   +wash(`M-47 4Q-43 ${h*.25}-37 ${h*.51}Q-50 ${h*.27}-47 4M34 2Q29 ${h*.19} 35 ${h*.44}Q44 ${h*.15} 34 2`,'#c997d742')
   +at(0,h-43,p('M-68-44Q-12-28 67-44L72 10Q14 33-70 10Z',wool,ink,6)
      +l('M-65 2Q2 21 68 3M-62-35Q4-22 61-36',gold,4.6)
      +laurel(15,0,.62,-72)),a);
 return {upper,fore:arm,cap:epaulette(sx,581,d*11)};
}
function glove(d,hand){
 const [x,y,a,shape]=hand;
 const open=p('M-26 29Q-50 12-64-15Q-70-29-56-30L-38-20Q-68-61-54-67Q-43-72-22-41Q-32-91-12-84Q-2-83 5-42Q20-87 32-76Q39-69 27-35Q51-67 62-53Q68-47 37 0L27 42-22 42Z',gloss,ink,6)+l('M-38-20Q-11-20-6 6M-2-25Q12-12 18-24','#a788c9',4);
 const fist=p('M-27 42Q-62 10-48-6Q-52-36-23-34Q-11-50 15-37Q45-42 45-14Q68 15 17 44Z',gloss,ink,6)
  +l('M-23-32Q-5-17 0-11M11-33Q24-24 26-13M-44-2Q-24-10-8 9','#a48bbb',4);
 const point=p('M-24 47Q-63 0-29-15L-25-77Q-22-100-1-90L7-26Q68-19 26 45Z',gloss,ink,6)
  +l('M-23-18L-5-9M5-23L19-8M-13-75L-14-56','#bea2dd',5);
 const which=shape==='wave'?open:shape==='point'?point:fist;
 return at(x,y,d>0?mirror(which):which,a,shape==='wave'?.91:.88);
}
module.exports={coat,jacket,legs,glove,sleeve,gem};
