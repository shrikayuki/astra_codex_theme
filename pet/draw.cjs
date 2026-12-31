'use strict';
// Shared shapes for the illustrated characters’ sparkles, hearts and icons.
const ink='#584054';
const tau=Math.PI*2;
const f=n=>Math.round(n*1000)/1000;
const g=(t,str,a=1)=>`<g transform="${t}"${a<1?' opacity="'+Math.max(0,f(a))+'"':''}>${str}</g>`;
const at=(x,y,s,angle=0,scale=1)=>g(`translate(${f(x)} ${f(y)}) rotate(${f(angle)}) scale(${f(scale)})`,s);
const op=(a,s)=>a>0?g('translate(0)',s,a):'';
const mirror=s=>g('scale(-1 1)',s);
const both=s=>s+mirror(s);
const p=(d,fill='none',color=ink,w=9)=>`<path d="${d}" fill="${fill}" stroke="${color}" stroke-width="${f(w)}"/>`;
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
module.exports={tau,f,g,at,op,both,p,l,e,r,star,heart,puff};
