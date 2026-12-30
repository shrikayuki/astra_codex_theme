'use strict';
// The coordinate system is seven drawing units per Codex pixel. The pivot at
// (0,1280) stays grounded across all motion cycles. Each shape is drawn anew.
const D = (()=>{
const ink='#584054', hairInk='#665270', violet='#967eb1', fine='#b3a1d0', deep='#694678';
const paper='#fffcff', hair='url(#hair)', lilac='url(#lilac)', skin='url(#skin)', milk='url(#milk)';
const tau=Math.PI*2;
const f=n=>Math.round(n*1000)/1000;
const g=(t,str,a=1)=>`<g transform="${t}"${a<1?' opacity="'+Math.max(0,f(a))+'"':''}>${str}</g>`;
const at=(x,y,s,angle=0,scale=1)=>g(`translate(${f(x)} ${f(y)}) rotate(${f(angle)}) scale(${f(scale)})`,s);
const rot=(a,x,y,s)=>g(`rotate(${f(a)} ${x} ${y})`,s);
const op=(a,s)=>a>0?g('translate(0)',s,a):'';
const mirror=s=>g('scale(-1 1)',s);
const both=s=>s+mirror(s);
const p=(d,fill='none',color=ink,w=9)=>`<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${f(w)}"/>`;
const wash=(d,fill)=>p(d,fill,'none',0);
const l=(d,color=ink,w=6)=>p(d,'none',color,w);
const e=(x,y,rx,ry,fill,color='none',w=0)=>`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${Math.max(0,f(rx))}" ry="${Math.max(0,f(ry))}" fill="${fill}" stroke="${color}" stroke-width="${f(w)}"/>`;
const r=(x,y,width,height,corner,fill,color=ink,w=7)=>`<rect x="${f(x)}" y="${f(y)}" width="${f(width)}" height="${f(height)}" rx="${corner}" fill="${fill}" stroke="${color}" stroke-width="${w}"/>`;
const star=(x,y,scale=1,fill='#fff1b9',edge='#be86bd')=>at(x,y,p('M0 -48C4 -18 11 -6 37 0C12 5 4 20 0 48C-6 21-14 7-37 0C-12-5-6-16 0-48Z',fill,edge,7),0,scale);
const heart=(x,y,scale=1,angle=0,fill='#ffbbd9',edge='#db709d')=>at(x,y,
 p('M0 39C-9 27-49 5-47-20C-44-47-12-50 1-24C11-54 49-47 48-19C47 4 15 27 0 39Z',fill,edge,8)
 +l('M-34-19Q-32-31-23-29','#fff9ff',7),angle,scale);
function puff(x,y,scale=1,color='#ffdf8c',angle=0){
 return at(x,y,p('M-11-47 Q-4-64 8-47L23-26 50-23Q67-22 55-6L36 15 39 43Q40 62 23 53L0 42-28 55Q-45 60-40 41L-36 15-56-5Q-68-19-51-23L-23-27Z',color,'#91628b',7)
 +l('M-14-31L-5-43M-43-12l9-2','#fffcea',6),angle,scale);
}
function knot(x,y,s,angle=0){
  let loops='',over='';
  for(let n=0;n<6;n++){
    const a=n*60;
    loops+=rot(a,0,0,l('M-23 28C-54 20-71-12-52-38C-40-54-15-59-1-48L19-33',ink,27)+l('M-23 28C-54 20-71-12-52-38C-40-54-15-59-1-48L19-33',paper,13));
    over+=rot(a,0,0,l('M-56-7C-48 12-32 22-14 22L12 22',ink,27)+l('M-56-7C-48 12-32 22-14 22L12 22',paper,14));
  }
  return at(x,y,e(0,0,61,61,'#bcaddc',ink,9)+loops+over+e(0,0,13,13,'#8964a7',ink,5),angle,s);
}
function bow(x,y,angle=0,s=1){
  const side=p('M-3 7Q-33 40-61 71L-38 67-33 92Q-12 57 0 11Z',lilac,deep,5.5)
    +p('M-5-12Q-55-52-62-30Q-74-4-65 30Q-59 43-6 13Z','url(#ribbon)',deep,6)
    +l('M-40-16Q-28-15-14-5M-34 13Q-22 6-10 8','#9072ba',5)+l('M-55-16l-2 13','#fff8ff',7);
  return at(x,y,both(side)+r(-14,-16,28,33,9,lilac,deep,6)+l('M-6-8h8',paper,5),angle,s);
}
function bead(x,y,s=1){
 return at(x,y,e(0,0,16,16,metal,ink,6)+e(-6,-6,5,5,'#fff'),0,s);
}
const metal='url(#pearl)';
function tassel(x,y,s,angle){
  return at(x,y,l('M0-5V133',ink,6)+bead(0,11,.85)
    +p('M0 29 23 57 0 85-23 57Z','#fff7fe',ink,6)
    +p('M0 44 10 58 0 70-10 58Z','#b595db',deep,4)+bead(0,99,.88)+bead(0,126,.72)
    +p('M-9 137Q-23 164-30 236Q-1 245 32 234Q18 173 10 137Z',lilac,ink,7)
    +l('M-6 149L-13 233M2 142L5 236M9 157L21 233','#a182c0',4)
    +l('M-12 139Q1 144 12 139',deep,6),angle,s);
}
const defs=`<defs>
<linearGradient id="hair" x1=".2" y1=".05" x2=".58" y2="1"><stop stop-color="#fffefe"/><stop offset=".44" stop-color="#fffaff"/><stop offset=".74" stop-color="#eee8ff"/><stop offset="1" stop-color="#e4d9fe"/></linearGradient>
<linearGradient id="silk" x2=".08" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="#f9f5ff"/><stop offset=".76" stop-color="#e2d6ff"/><stop offset="1" stop-color="#d2bdeb"/></linearGradient>
<linearGradient id="lilac" x1=".2" y1=".14" x2=".75" y2="1"><stop stop-color="#fdf9ff"/><stop offset=".42" stop-color="#daccf8"/><stop offset=".83" stop-color="#bca6e6"/><stop offset="1" stop-color="#a88bd1"/></linearGradient>
<linearGradient id="wing" x2=".15" y2=".98"><stop stop-color="#9a80d6"/><stop offset=".37" stop-color="#d6c3fc"/><stop offset=".72" stop-color="#eee7ff"/><stop offset="1" stop-color="#f8efff"/></linearGradient>
<linearGradient id="pearl" x1="0" y1=".2" x2="1" y2=".6"><stop stop-color="#d1b8e8"/><stop offset=".32" stop-color="#fffaff"/><stop offset=".66" stop-color="#fff"/><stop offset="1" stop-color="#d0bce8"/></linearGradient>
<linearGradient id="ribbon" x1=".16" y1="0" x2=".7" y2=".86"><stop stop-color="#ecdfff"/><stop offset=".45" stop-color="#b99cdf"/><stop offset="1" stop-color="#eadfff"/></linearGradient>
<linearGradient id="milk" x1=".1" y1=".15" x2=".62" y2="1"><stop stop-color="#fffeff"/><stop offset=".6" stop-color="#f9f3ff"/><stop offset="1" stop-color="#e3dafa"/></linearGradient>
<linearGradient id="skin" x2=".2" y2="1"><stop stop-color="#ffdae0"/><stop offset=".52" stop-color="#fff0ec"/><stop offset="1" stop-color="#fff4f2"/></linearGradient>
<radialGradient id="blush"><stop stop-color="#ff96ac" stop-opacity=".77"/><stop offset=".58" stop-color="#ffa3bc" stop-opacity=".43"/><stop offset="1" stop-color="#ffacc4" stop-opacity="0"/></radialGradient>
<radialGradient id="flush"><stop stop-color="#ffb7ca" stop-opacity=".4"/><stop offset="1" stop-color="#ffcccf" stop-opacity="0"/></radialGradient>
<linearGradient id="iris" x1=".16" y1=".02" x2=".28" y2="1"><stop stop-color="#25163d"/><stop offset=".26" stop-color="#563379"/><stop offset=".63" stop-color="#945ad0"/><stop offset=".85" stop-color="#dda0fc"/><stop offset="1" stop-color="#ffc6e3"/></linearGradient>
<linearGradient id="lash" x2=".93" y2=".45"><stop stop-color="#643456"/><stop offset=".55" stop-color="#39203e"/><stop offset="1" stop-color="#76406b"/></linearGradient>
<linearGradient id="horn" x1=".02" y1=".35" x2=".99" y2=".65"><stop stop-color="#ae97d0"/><stop offset=".22" stop-color="#f4edff"/><stop offset=".54" stop-color="#fff"/><stop offset=".9" stop-color="#eee8fa"/><stop offset="1" stop-color="#c8b1d8"/></linearGradient>
<linearGradient id="lip" x1=".35" y1=".3" x2=".6" y2=".95"><stop stop-color="#ff94b2"/><stop offset="1" stop-color="#ffc7d1"/></linearGradient>
<linearGradient id="blue" x1=".1" y1="0" x2=".65" y2=".96"><stop stop-color="#d3faff"/><stop offset="1" stop-color="#9c9bdf"/></linearGradient>
<linearGradient id="yolk" x2=".3" y2="1"><stop stop-color="#fff8bc"/><stop offset=".58" stop-color="#ffdd86"/><stop offset="1" stop-color="#f9a979"/></linearGradient>
<linearGradient id="berry" x1=".16" y1=".22" x2=".72" y2=".87"><stop stop-color="#ffbcce"/><stop offset=".48" stop-color="#ff7fa8"/><stop offset="1" stop-color="#f24978"/></linearGradient>
<radialGradient id="aura"><stop stop-color="#fff5b2"/><stop offset=".46" stop-color="#ffeeba" stop-opacity=".72"/><stop offset="1" stop-color="#ffdfa7" stop-opacity="0"/></radialGradient>
<pattern id="hatch" width="18" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
<path d="M4-3L3 25M13 1l1 18" stroke="#8e67be" stroke-width="3" stroke-opacity=".21"/></pattern>
</defs>`;
return {ink,hairInk,violet,fine,deep,paper,hair,lilac,skin,milk,metal,tau,f,g,at,rot,op,mirror,both,p,wash,l,e,r,star,heart,puff,knot,bow,bead,tassel,defs};
})();
module.exports=D;
