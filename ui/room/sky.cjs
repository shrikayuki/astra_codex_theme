'use strict';
// Original sky, brand and small watercolour seals. CSS variables let the
// celestial details stay legible over both the day and night gradients.
const {heart,puff,at,l,p,e,star,both}=require('../../pet/draw.cjs');
function berryFruit(x,y,s=1,a=0){
 const pips=[[-39,-30],[2,-42],[37,-31],[-54,-2],[-20,2],[19,-3],[53,0],[-36,30],[1,33],[30,28],[-8,59],[14,58]].map(([x,y])=>e(x,y,4,7.4,'#fff3d7')).join('');
 return at(x,y,p('M0 101Q-43 76-69 26Q-101-36-58-61Q-22-91 5-60Q58-89 84-35Q102 12 42 77Q11 104 0 101Z','#ff91ab','#923c66',8.5)
   +pips+l('M-66-19Q-58-41-46-39','#ffe1ea',10)
   +p('M3-70Q-45-104-81-71L-42-58Q-72-39-59-26Q-31-41-19-43L-1-18Q9-23 17-47Q52-25 63-35L49-55 74-67Q53-91 21-73L31-102 10-107Z','#ade7b9','#537a7a',7)
   +l('M-37-68L-14-64M12-52l17-9','#f2ffc8',5),a,s);
}
const icon=(view,body,cls='')=>`<svg class="${cls}" aria-hidden="true" viewBox="${view}" fill="none" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const star4='M0-11Q1-2 9 0Q1 1.5 0 11Q-1.2 1.4-9 0Q-1-1.8 0-11Z';
const planet=`<defs>
 <linearGradient id="planet-glaze" x1=".15" y1="0" x2=".88" y2="1"><stop stop-color="#ffc7dd"/><stop offset=".53" stop-color="#c7a1ef"/><stop offset="1" stop-color="#926acb"/></linearGradient>
 </defs>
 <g stroke="#5c497c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
 <g fill="#fdf8ff"><path d="M16 26Q4 18 22 3Q21 15 30 17"/><path d="M44 17Q52 14 51 3Q67 19 55 27"/></g>
 <circle cx="35" cy="35" r="23" fill="url(#planet-glaze)"/>
 <path d="M15 37Q19 15 39 15Q20 13 15 37" stroke="#fff5ff"/>
 <path d="M56 22Q80 15 62 33C46 54-9 61 6 44L12 38 13 43C28 44 50 34 56 27Z" fill="#ffdf99"/>
 <path d="M28 29v2m10-3v2M31 33q3 3 5-1" stroke-width="2.9"/>
 <path d="M58 40l3 6 6 1-4 5 1 6-6-3-6 3 1-7-4-4 6-1Z" fill="#ffdb83" stroke-width="2.2"/>
 </g><path d="M7 22q1 8 7 9-6 1-7 8-1-7-7-8 6-1 7-9M61 2q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7" fill="#9773ce"/>`;
const logo=icon('-1 0 73 65',planet,'planet');
const fave='data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64');
const seals=[
 icon('-69 -65 138 130',heart(0,3,1.18,-10,'#ff9fbe','#bf567f'),'seal'),
 icon('-107 -121 216 245',berryFruit(0,0,1.03,17),'seal'),
 icon('-72 -70 144 144',puff(0,-3,1.1,'#ffde85',12)+both(l('M-29 6Q-21 15-14 5','#87506c',5)),'seal'),
 icon('-70 -68 140 136',at(0,0,e(0,0,41,41,'#a7ecee','#4d889a',7)+p('M-40 -8C-101 12-44 27 28 17Q86 6 42-11L42 0Q53 3 18 8Q-29 14-40 1Z','#fff2b4','#63869d',5),-25)+star(42,-35,.45,'#ffdb89','#c680ac'),'seal'),
 icon('-72 -68 144 136',p('M-54-15L-35-51H35L54-15 0 55Z','#bd97fa','#744eb6',7)+l('M-52-15H52M-23-13L1-50 26-13 0 54-23-13','#fff6ff',6),'seal'),
 icon('-68 -65 136 136',heart(0,3,1.15,12,'#fdabc4','#ac5886')+star(31,-25,.66,'#ffefbc','#ce8991'),'seal')
];
function seed(n){
 return ()=>((n=n*16807%2147483647)/2147483647);
}
function sky(){
 const rnd=seed(4174),num=n=>n.toFixed(1);
 let stars='';
 for(let i=0;i<252;i++){
   const x=num(1600*rnd()),y=num(813*rnd());
   const col=['#fffdfd','#fff','#fffcde','#fff','#fdf8ff'][i%5];
   stars+=i%8?`<circle cx="${x}" cy="${y}" r="${num(.6+1.8*rnd())}" fill="${col}" opacity="${num(.43+.5*rnd())}"/>`:
    `<path transform="translate(${x} ${y}) scale(${num(.2+.66*rnd())})" fill="${col}" d="${star4}"/>`;
 }
 const bigstar=(x,y,s,fill='#fff9ce',stroke='#ffffff')=>at(x,y,p(star4,fill,stroke,.7),0,s);
 const cloud=(x,y,s,a)=>at(x,y,`<g opacity="${a}">${p('M-300 160Q-250 36-125 68Q-92 18-56 37Q-25-29 51 9Q95-12 151 50Q244 11 276 114L394 154V420H-300Z','url(#cloud-light)','none',0)}
    ${l('M-159 88Q-107 23-59 50Q-18-5 42 19Q96-3 137 48','var(--puff-edge)',2.9)}</g>`,0,s);
 const skyBody=`<defs>
   <linearGradient id="cloud-light" x1=".2" y1="0" x2=".5" y2="1"><stop stop-color="var(--puff-high)"/><stop offset=".5" stop-color="var(--puff-low)"/><stop offset="1" stop-color="var(--puff-fade)"/></linearGradient>
   <linearGradient id="meteor" x2="1" y2="0"><stop stop-color="#ffffff"/><stop offset=".84" stop-color="#fff9fc" stop-opacity="0"/></linearGradient>
   <radialGradient id="luna" cx="35%" cy="28%" r="74%"><stop stop-color="#fffbde"/><stop offset=".61" stop-color="#ffdf99"/><stop offset="1" stop-color="#fac2a6"/></radialGradient>
   <radialGradient id="pink" cx="15%" cy="20%" r="78%"><stop stop-color="#fffbf5"/><stop offset=".57" stop-color="#ffb9d3"/><stop offset="1" stop-color="#bf91e8"/></radialGradient>
 </defs>
 ${stars}
 <g fill="none" stroke-linecap="round" stroke="var(--stelline)" stroke-width="1.5" opacity=".69">
 <path d="M-70 383L62 301 108 322 207 226 136 157 62 301" stroke-dasharray="3 5"/><path d="M1393 143L1514 201 1455 286 1542 418 1620 400" stroke-dasharray="4 4"/>
 </g>
 ${[[62,301],[108,322],[207,226],[136,157],[1393,143],[1514,201],[1455,286],[1542,418]].map(([x,y])=>e(x,y,4,4,'#fffef4')+e(x,y,8,8,'none','#fff9ee',1)).join('')}
 ${[[263,196,250],[700,118,150],[72,511,188],[1311,589,271],[524,390,170],[1187,206,179],[1520,301,222]].map(([x,y,w])=>
   at(x,y,`<path d="M0-1.6L${w} 0L0 1.6Z" fill="url(#meteor)"/>`+e(0,0,2.8,2.8,'white'),-26)).join('')}
 <g opacity=".77">
 ${cloud(111,641,1.1,.91)}${cloud(670,734,1.21,.93)}${cloud(1279,611,1.5,.93)}${cloud(1590,530,1.3,.7)}</g>
 ${cloud(-89,561,1.23,.88)}${cloud(1614,654,1.07,.97)}
 ${cloud(292,787,1,.9)}${cloud(546,818,1.4,.96)}${cloud(984,796,1.17,.87)}${cloud(1333,749,1,.83)}
 ${bigstar(167,395,1.42)}${bigstar(206,363,.62,'#fff')}${bigstar(1531,487,1.18)}
 ${bigstar(1432,679,.77,'#ffefe1')}${bigstar(86,525,.85,'#ffefe1')}${bigstar(1451,308,1.6)}
 <g transform="translate(93 490) rotate(-29)" opacity=".86">
 <ellipse cx="0" cy="0" rx="75" ry="17" stroke="#fff5fa" stroke-width="2.6"/>
 <circle r="36" fill="url(#pink)" stroke="#fff9fe" stroke-width="2.4"/>
 <path d="M-75 0A75 17 0 0 0 75 0" stroke="#fff2d6" stroke-width="6" fill="none"/>
 <path d="M-27-7Q-20-30 1-30M-20 23Q-5 33 13 27" stroke="#ffeff9" stroke-width="2.2"/>
 <path d="M49-21q6 4 5 10M-44 29l-20-8" stroke="#fffeeb" stroke-width="3.1"/>
 </g>
 <g fill="url(#luna)" transform="translate(1503 176) rotate(-18)" stroke="#fff9e5" stroke-width="2">
 <path d="M-4-44C-34-5-5 44 39 24C25 53-34 53-43 4Q-48-29-4-44Z"/></g>
 ${bigstar(1514,156,1.1)}${bigstar(1543,128,.65)}
 `;
 return icon('0 0 1600 900',skyBody,'sky').replace('<svg ','<svg preserveAspectRatio="xMidYMid slice" ');
}
function halo(){
  const rnd=seed(91);
  const rays=Array.from({length:65},(_,i)=>{
    const a=(i*51+21)*Math.PI/180;
    const r=205+114*rnd();
    return at(r*Math.cos(a),r*Math.sin(a),i%6?e(0,0,1.8,1.8,'#fff'):
      p(star4,'#fffad8','white',1),0,rnd()*.9+.32);
  }).join('');
  return icon('-385 -345 770 690',
    `<defs><radialGradient id="planet-halo"><stop stop-color="#fff9ee" stop-opacity=".86"/><stop offset=".7" stop-color="#fef3ff" stop-opacity=".28"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
    <linearGradient id="sugar-ring"><stop stop-color="#fffcf8"/><stop offset=".46" stop-color="#fff9d0"/><stop offset="1" stop-color="#fffaff"/></linearGradient></defs>
    <circle r="313" fill="url(#planet-halo)"/>
    <g fill="none" stroke="#fffdf9" opacity=".8"><circle r="249" stroke-width="1.8"/>
    <circle r="259" stroke-dasharray="2 8" stroke-width="1.85"/><circle r="233" opacity=".64"/>
    <g transform="rotate(-22)"><ellipse rx="346" ry="92" stroke-width="2" stroke="url(#sugar-ring)"/><ellipse rx="327" ry="116" stroke-dasharray="8 7"/>
    <circle cx="336" cy="22" r="7" fill="#ffe7b8"/><circle cx="-313" cy="39" r="4" fill="#ffbada"/></g></g>
    ${rays}${at(-207,-149,p(star4,'#ffe09f','white',1),-6,1.7)}
    ${at(194,-177,p(star4,'white','#fffbe9',1),0,1.2)}
    ${at(257,42,puff(0,0,1,'#ffde85',11).replace('#91628b','#fff9e9'),0,.31)}
    ${at(-267,39,heart(0,0,1,-16,'#ffb5ce','white'),0,.36)}
    ${at(-215,139,p(star4,'#ffdd98','white',1),-6,1.2)}`,'halo');
}
module.exports={sky,halo,logo,fave,seals};
