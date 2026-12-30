'use strict';
const glyphs = require('lucide');
const fs = require('node:fs');
const path = require('node:path');

const icons = [
  'Timer','TimerReset','SunMedium','Waves','ImagePlus',
  'PanelLeft', 'SquarePen','BookOpen','Star','Palette','Images','ArrowUp','Send','FolderOpen',
  'Download','ChevronDown','ChevronRight','ArrowUpRight','Check','X','Clipboard','Copy',
  'ClipboardCheck','Command','Search','CircleHelp','Terminal','Menu','Bookmark','BookmarkCheck',
  'Settings2','Trash2','Plus','MessageCircle','Dices','StarOff','RotateCw','Sun','Moon','Maximize2',
  'PawPrint','Sparkles','BookMarked','Folder','Laptop','ExternalLink','Dot','CircleCheck','Eye',
  'CircleAlert','FileCode2','ChevronLeft','WandSparkles','Info','SlidersHorizontal','Monitor','Orbit',
  'Gem','FolderPlus','Play','Pause','ShieldCheck','Keyboard','Heart','Link','PackageOpen','RefreshCw',
  'Image','FileText','PanelLeftOpen','ScrollText','SquareTerminal','Layers','Box','CodeXml','Save','Zap','Camera','PictureInPicture2','HandHeart'
];
const license = fs.readFileSync(path.resolve(path.dirname(require.resolve('lucide')),'../../LICENSE'),'utf8');
function sprites() {
  return '<svg aria-hidden="true" class="sprites" xmlns="http://www.w3.org/2000/svg"><defs>'+
    icons.map(name=>{
      if (!glyphs[name]) throw new Error(name);
      const glyph=glyphs[name].map(([tag,attrs])=>
        '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
      return '<symbol id="i-'+name+'" viewBox="0 0 24 24">'+glyph+'</symbol>';
    }).join('')+'</defs></svg>';
}
function icon(id,cls='') {
  return '<svg class="icon '+cls+'" aria-hidden="true"><use href="#i-'+id+'"></use></svg>';
}
const emblem = `<svg viewBox="0 0 60 60" class="emblem" fill="none" aria-hidden="true">
<defs><linearGradient id="brand" x1="0" y1="0" x2=".55" y2="1"><stop stop-color="#fff"/><stop offset=".51" stop-color="#d9c9ff"/><stop offset="1" stop-color="#968bfa"/></linearGradient></defs>
<g fill="url(#brand)">
<path d="M30 3c2.3 16.6 3.6 21.6 16.6 25C34 30.9 32.4 36.4 30 54c-2.3-17.3-4-23.1-16.5-26C26.2 24.6 27.8 19.4 30 3Z"/>
<path id="wing" d="M21 23C14 21 10 16 8 9c-.2 8.3 1.8 14 8.5 16.1L21 23Zm-8.5 6C7.3 27 4 22 2 18.5 2.8 32.9 11.9 43 23.5 45c-7-3.8-10.1-8-11-12.8 4.2 1.6 8.2 4.2 11.6 8.2C22.7 34.6 19 31.1 12.5 29Z"/>
<use href="#wing" transform="translate(60 0) scale(-1 1)"/>
</g>
<path d="M30 20l2.6 8L30 36l-2.6-8Z" fill="#42416f"/>
<g stroke="url(#brand)" stroke-width="1.25" opacity=".9"><path d="M15 15a20 20 0 0 1 10-5m10 0a20 20 0 0 1 10 5M13 42q8 8 13 8m8 0q5 0 13-8"/></g>
</svg>`;
const starD = 'M0-10Q.7-.9 8 0Q.7.9 0 10Q-.7.9-8 0Q-.7-.9 0-10';
const star = `<svg viewBox="-8 -10 16 20" aria-hidden="true" class="north-star"><path d="${starD}" fill="currentColor"/></svg>`;
function dots(seed,count,width,height,alpha=0.75) {
  function r(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  return Array.from({length:count},()=>{
    const x=(r()*width).toFixed(1),y=(r()*height).toFixed(1),a=(.13+r()*alpha).toFixed(2);
    if(r()<.04) return `<path d="${starD}" transform="translate(${x} ${y}) scale(${(.18+r()*.35).toFixed(2)})" opacity="${a}"/>`;
    return `<circle cx="${x}" cy="${y}" r="${(.25+r()*.7).toFixed(2)}" opacity="${a}"/>`;
  }).join('');
}
function orrery(){
  const points=[[13,163],[45,139],[54,94],[98,75],[131,87],[169,63],[201,67],[209,103],[186,126],[155,121],[142,149],[157,164],[178,157],[186,126]];
  return `<svg class="orrery" aria-hidden="true" viewBox="0 0 250 246" fill="none">
  <defs><radialGradient id="pulse"><stop stop-color="currentColor" stop-opacity=".85"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>
  <g fill="currentColor">${dots(4,124,250,225)}</g>
  <g stroke="currentColor" stroke-width=".65" opacity=".27"><circle cx="126" cy="122" r="91"/>
  <ellipse cx="126" cy="122" rx="116" ry="48" transform="rotate(-33 126 122)"/>
  <circle class="chart-ring" cx="126" cy="122" r="96" stroke-dasharray="1 6"/><ellipse cx="126" cy="122" rx="77" ry="32" transform="rotate(-33 126 122)"/>
  <circle cx="126" cy="122" r="65"/><path d="M126 5v27M126 213v26M15 122h25m170 0h25"/></g>
  <g class="compass-orbit" stroke="currentColor" fill="currentColor" stroke-width=".6"><circle cx="126" cy="31" r="9" fill="url(#pulse)" stroke="none"/><path d="M126 24L130 31L126 38L122 31Z" /></g>
  <polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="currentColor" stroke-width=".85" opacity=".6"/>
  <g fill="currentColor">${points.slice(0,-1).map(([x,y],i)=>i%3===0?
    `<g transform="translate(${x} ${y})"><circle r="12" fill="url(#pulse)" opacity=".68"/><path d="${starD}" transform="scale(.82)"/><circle r="2.3" fill="white"/></g>`:
    `<circle cx="${x}" cy="${y}" r="1.7"/>`).join('')}</g>
  <text x="72" y="185" fill="currentColor" opacity=".74" font-size="7" letter-spacing="2.6" font-family="Georgia,serif">DRACO</text>
  </svg>`;
}
function badges(){
  const items=[
  ['world','#efffff','#73e1ee','#3166b9','#111b55',`
    <g transform="rotate(-28 40 40)">
    <ellipse cx="40" cy="40" rx="36" ry="8" fill="none" stroke="#affcff" opacity=".72" stroke-width="1.3"/>
    <circle cx="40" cy="40" r="21" fill="url(#world)" stroke="#a2f4ff" stroke-width=".9"/>
    <g fill="none" stroke="#ccfcff"><path d="M20 32Q39 38 59 32M23 28Q37 33 56 28m-29-4 18 3 8-2M21 46Q41 52 59 46m-35 6q17 4 33 0" opacity=".38"/><path d="M19 41C19 21 39 14 54 25" opacity=".84"/></g>
    <path d="M5 39c0 14 70 14 70 0C78 52 2 54 5 39" fill="#83d3ff"/>
    <path d="M4 39c0 12 72 12 72 0" stroke="#ecfcff" stroke-width="1.3" fill="none"/>
    <path d="M4 43c5 11 63 11 72 0" fill="none" stroke="#69c9ff" stroke-width=".8"/>
    </g><path d="${starD}" transform="translate(20 16) scale(.41)"/><circle cx="63" cy="53" r="2.5" fill="#a5f6ee"/>`],
  ['prism','#fff5ff','#dfa9ff','#865ce2','#39266c',`
    <g fill="none" stroke-width=".7" stroke="#c299ff">
      <circle cx="39" cy="39" r="29" stroke-dasharray="40 3 6 7"/>
      <ellipse cx="39" cy="39" rx="34" ry="10" transform="rotate(-33 39 39)"/>
      <ellipse cx="39" cy="39" rx="34" ry="10" transform="rotate(33 39 39)"/>
    </g>
    <path d="m39 11 19 28-19 27-19-27Z" fill="url(#prism)" stroke="#f4ceff"/>
    <path d="m39 11 8 28-8 27-8-27Z" fill="#f6d8ff" opacity=".6"/>
    <path d="m39 66 19-27-19 7-19-7Z" fill="#673dc7" opacity=".76"/>
    <path d="m39 11-8 28 8 27m0-55 8 28-8 27m-19-27 19 7 19-7-19-6Z" fill="none" stroke="#f4d2ff" stroke-width=".8"/>
    <path d="${starD}" transform="translate(58 19) scale(.55)"/><path d="${starD}" transform="translate(18 55) scale(.5)"/>`],
  ['pathfinder','#fffde4','#ffda92','#c58246','#793951',`
    <g transform="rotate(35 40 40)">
    <path d="M36 39 32 70l4-4 4 11 4-11 4 4-4-31Z" fill="#ffb957" opacity=".33"/>
    <path d="M40 69 36 49h8Z" fill="#ffe3a4"/>
    <path d="m17 59 4-20 19-30 19 30 4 20-23-12Z" fill="url(#pathfinder)" stroke="#ffe4a0" stroke-width=".95"/>
    <path d="m40 9 9 41-9-6-9 6Z" fill="#ffe8b4"/>
    <path d="m40 9 9 41 14 9-13-18Zm0 0-9 41-14 9 13-18Z" fill="#723746" opacity=".8"/>
    <path d="m40 11-5 32 5-4 5 4Z" fill="#9b5e4a"/>
    <path d="m40 21-2.4 13 2.4-2 2.4 2Z" fill="#fff9d5"/>
    <path d="m19 56 11-15 10-31 10 31 11 15m-33-3v6m24-6v6" fill="none" stroke="#fffacd" stroke-width="1.1"/>
    </g><path d="${starD}" transform="translate(28 16) scale(.5)"/><path d="${starD}" transform="translate(62 56) scale(.38)"/>`]
  ];
  return items.map(([id,a,b,c,d,shape],idx)=>`<svg aria-hidden="true" class="orb" viewBox="0 0 80 80" fill="${a}">
    <defs><radialGradient id="${id}" cx="30%" cy="15%" r="86%">
    <stop stop-color="${a}"/><stop offset=".25" stop-color="${b}"/><stop offset=".78" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></radialGradient>
    <radialGradient id="glow-${id}"><stop stop-color="${b}" stop-opacity=".52"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="40" cy="40" r="40" fill="url(#glow-${id})"/>${dots(idx+155,28,78,76)}${shape}</svg>`);
}
module.exports={license,sprites,icon,emblem,star,orrery,badges};
