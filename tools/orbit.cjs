'use strict';
// Draw the four transparent instruments once, at build time. No SVG runtime
// or font dependency. All coordinates here are device-independent pixels.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const lilac='#d9bcff',ice='#97efff',gold='#ffe1a8',snow='#fcf6ff';
const svg=(w,h,content)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${2*w}" height="${2*h}" viewBox="0 0 ${w} ${h}" fill="none">
<defs>
 <linearGradient id="light" x2="1" y2="0">
  <stop stop-color="#9ebdff" stop-opacity="0"/><stop offset=".23" stop-color="#78e7ff"/>
  <stop offset=".57" stop-color="#cabaff"/><stop offset="1" stop-color="#fdceff"/>
 </linearGradient>
 <linearGradient id="pole" x2="0" y2="1">
  <stop stop-color="#b285ff" stop-opacity="0"/><stop offset=".16" stop-color="#9f94ff"/>
  <stop offset=".42" stop-color="#91faff"/><stop offset=".72" stop-color="#dbc1ff"/>
  <stop offset="1" stop-color="#a183ff" stop-opacity="0"/>
 </linearGradient>
 <linearGradient id="dusk" x2="1" y2="0">
  <stop stop-color="#372175" stop-opacity=".52"/><stop offset=".4" stop-color="#364d9b" stop-opacity=".32"/>
  <stop offset=".87" stop-color="#51409b" stop-opacity=".12"/><stop offset="1" stop-color="#5a408c" stop-opacity="0"/>
 </linearGradient>
 ${['#8164ff','#60baff','#ffc7a9'].map((c,i)=>`<radialGradient id="halo${i}"><stop stop-color="${c}"/><stop offset=".45" stop-color="${c}" stop-opacity=".36"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
</defs>
${content}</svg>`);
const series=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const glow=(x,y,rx,ry,i,opacity)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#halo${i})" opacity="${opacity}"/>`;
const gem=(x,y,r,color,opacity=1)=>`<g opacity="${opacity}" transform="translate(${x} ${y}) scale(${r/10})">
  <path d="M0-11 Q1-1.8 9 0 Q1 1.2 0 11 Q-1 1.2-9 0 Q-1-1.8 0-11Z" fill="${color}"/>
  <path d="M0-8L1.6 0L0 8L-1.6 0Z" fill="white" opacity=".87"/></g>`;
const wings=body=>`<g>${body}</g><g transform="scale(-1 1)">${body}</g>`;
function crown(){
  return svg(688,32,`<g transform="translate(344 0)">
   ${glow(0,4,317,25,0,.54)}${glow(0,6,118,23,1,.39)}
   ${wings(`
    <path d="M-340 2.5H-176L-166 8.5H-107L-96 4.5H-55L-44 10.5H-22L-13 6" stroke="url(#light)" opacity=".96"/>
    <path d="M-233 7.5H-195L-184 13H-115 M-72 8.5H-56L-43 15H-26" stroke="url(#light)" stroke-width=".7" opacity=".75"/>
    <path d="M-167 1L-159 5H-126L-110 1Z" fill="#b2a1fe" opacity=".55"/>
    <path d="M-96 10H-65" stroke="${ice}" stroke-width="1.8" stroke-dasharray="2 4" opacity=".68"/>
    <path d="M-41 4.5L-14 4.5L-1 17.5" stroke="${gold}" opacity=".92"/>
    <path d="M-14 1L-9 1L-2 9.5Z" fill="${ice}" opacity=".56"/>
    ${gem(-174,5,4,ice)}${gem(-45,10.5,4,gold)}
   `)}
   ${glow(0,10,21,21,2,.74)}${gem(0,10,9,gold)}
   <path d="M-13 10L0 22L13 10" stroke="${lilac}" stroke-width=".8" opacity=".68"/>
  </g>`);
}
function horizon(){
  return svg(820,36,`<g transform="translate(410 36) scale(1 -1)">
    ${glow(0,0,410,31,0,.42)}${glow(0,0,164,20,1,.45)}
    ${wings(`<path d="M-408 3H-274L-259 8H-165L-144 3H-115L-99 8H-37L-22 4H-13" stroke="url(#light)"/>
      <path d="M-300 3H-274L-261 8H-243L-264 1H-300Z" fill="${ice}" opacity=".62"/>
      <path d="M-229 13H-196M-138 9H-118L-109 12H-86" stroke="${ice}" stroke-width=".9" opacity=".69"/>
      <path d="M-86 3H-47" stroke="${gold}" stroke-width="1.5" stroke-dasharray="1 5"/>
      <path d="M-59 13H-39L-33 10H-20L-14 5" stroke="${lilac}" opacity=".8"/>
      <path d="M-23 2.5L-13 2.5L0 17L0 22L-15 6Z" fill="${lilac}" opacity=".72"/>
      ${gem(-156,5.5,4,gold)}${gem(-31,10,3,ice)}
    `)}
    ${glow(0,8,19,19,2,.64)}${gem(0,8,7.5,gold)}
  </g>`);
}
function edge(){
  return svg(18,532,`
    <path d="M1.5 1V94L6.5 105V185L2.5 196V330L6.5 341V433L1.5 444V531" stroke="url(#pole)" stroke-width="1.25"/>
    <path d="M2 78V154M2 395V462" stroke="${lilac}" stroke-width="2.8" opacity=".68"/>
    <path d="M6.5 208V248M6.5 279V319" stroke="${ice}" stroke-dasharray="2 6" stroke-width="1.5"/>
    <path d="M10 103V123M10 407V427" stroke="${ice}" stroke-width="1" opacity=".85"/>
    ${glow(1,263,17,74,1,.53)}
    <path d="M6 250L13 263L6 276L-1 263Z" stroke="${lilac}" stroke-width=".9"/>
    ${gem(6,263,7.2,gold)}${gem(6,183,3.5,ice)}${gem(6,343,3.5,lilac)}
  `);
}
function port(){
  // A tilted astrolabe, fine altitude ticks and a constellation picked out in
  // warm white. Keep all light off the text column except for a faint wash.
  const nodes=[[29,189],[42,151],[76,143],[98,107],[128,117],[157,79],[186,75],[171,103],[205,137],[190,165],[156,141],[120,163],[98,205],[67,196]];
  return svg(274,312,`
    ${glow(38,168,188,153,0,.39)}
    ${glow(115,219,175,91,1,.26)}
    <g transform="translate(113 157) rotate(-29)" stroke="#b9acff" stroke-width=".78">
     <circle r="105" opacity=".31"/><circle r="98" stroke-dasharray="54 9 23 12" opacity=".54"/>
     <circle r="85" stroke-dasharray="2 4" opacity=".57"/><circle r="56" opacity=".33"/>
     <circle r="18" opacity=".44"/><circle r="126" stroke-dasharray="2 6" opacity=".24"/>
     <ellipse rx="155" ry="36" stroke="${ice}" opacity=".49"/>
     <ellipse rx="155" ry="30" stroke-width=".6" opacity=".41"/>
     <path d="M-116 0H116 M0-114V114 M-57-57L57 57 M-57 57L57-57" opacity=".22"/>
     <path d="M-78-79A111 111 0 0 1 43-102 M77 80A111 111 0 0 1-34 106" stroke="${lilac}" opacity=".62"/>
     ${series(72,i=>`<path transform="rotate(${5*i})" d="M0-104v${i%6?3:8}" opacity="${i%6?.3:.56}"/>`)}
     <g fill="${gold}" stroke="none"><circle cx="0" cy="-98" r="1.65"/><circle cx="98" cy="0" r="1.6"/><circle cx="0" cy="98" r="1.65"/></g>
    </g>
    <g opacity=".65">
     <path d="M${nodes.map(n=>n.join(' ')).join('L')}" stroke="#b9e7ff" stroke-width=".87"/>
     ${nodes.map(([x,y],i)=>glow(x,y,8,8,i%2,.5)+gem(x,y,i%4?3.7:6,i%3?snow:gold,.82)).join('')}
     ${gem(113,157,10,gold,.86)}${gem(15,103,4,ice)}${gem(232,195,5,lilac)}
    </g>
    ${series(45,i=>`<circle cx="${(i*i*73+47*i+3)%233}" cy="${(i*103+20)%270+19}" r="${i%4?.6:1.1}" fill="${i%2?lilac:ice}" opacity="${i%3?.52:.73}"/>`)}
  `);
}
function wash(){
  return svg(284,552,`<rect width="284" height="552" fill="url(#dusk)"/>
    ${glow(16,0,270,137,0,.45)}${glow(5,414,191,172,1,.17)}
    <path d="M4 1.5H69L78 5H156" stroke="url(#light)" opacity=".92"/>
    <path d="M4 1V79" stroke="url(#pole)" stroke-width="1.8"/>
    <path d="M18 547H154L169 551H222" stroke="url(#light)" opacity=".66"/>
    ${gem(157,5,3.6,gold,.91)}
  `);
}
const sprites={crown,horizon,edge,port,wash};
async function stage(dir){
  const dest=path.join(dir,'assets/orbit');
  fs.mkdirSync(dest,{recursive:true});
  for(const [name,draw] of Object.entries(sprites)){
    await sharp(draw()).webp({lossless:true,effort:4}).toFile(path.join(dest,name+'.webp'));
  }
}
module.exports={stage};
