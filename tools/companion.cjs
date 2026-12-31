'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {runtime}=require('./room.cjs');
const {sprites,license}=require('../ui/art.cjs');
const read=name=>fs.readFileSync(path.join(__dirname,'../ui',name),'utf8');
const soundNames=['pat','bubble','flutter','land','purr','stardust','choose','welcome'];
function clips(){
 return Object.fromEntries(soundNames.map(name=>{
   const wav=fs.readFileSync(path.join(__dirname,'../sounds',name+'.wav'));
   return [name,'data:audio/wav;base64,'+wav.toString('base64')];
 }));
}
// Both the offline launcher and the isolated desktop window draw the same
// artwork, highlights and props as the 192x208 native cells.
function engine(){
 return `;(()=>{
 'use strict';
 ${runtime(false)}
 ${read('room/canvas.js')}
 const sounds=${JSON.stringify(clips())};
 const library=loadModule('catalog').packs.flatMap(p=>p.actions);
 const {pose}=loadModule('moves');
 const {createShuffle}=loadModule('shuffle');
 window.qunxingIcons=name=>typeof name==='string'&&/^[A-Za-z0-9]+$/.test(name)?'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"></use></svg>':'';
 window.createQunxing=canvas=>{
   canvas.dataset.clean='true';
   const drawFrame=createSurface(canvas);
   if(!drawFrame)throw Error('此浏览器不支持 Canvas 2D，请升级浏览器。');
   const painted=portraitRenderer(canvas,drawFrame);
   return {sounds,createShuffle,actions:library,painted:loadModule('painted').petArt.actions,drawArt:painted.draw,draw(n,t){
      if(!Number.isInteger(n)||n<0||n>=library.length||!Number.isFinite(t))return;
      painted.drawMove(pose(Math.floor(n/9),n%9,t));
   }};
 };
})();
${read('buddy.js')}`;
}
function documentPage(js=engine()){
 const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>群星 · 桌面伙伴</title>
<style>
*{box-sizing:border-box}
html,body{width:100%;height:100%;margin:0;font:14px "PingFang SC","Microsoft YaHei",system-ui,sans-serif}
.sprites{width:0;height:0;position:absolute}
.icon{width:18px;height:18px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.8}
button{font:inherit;cursor:pointer}
[hidden]{display:none!important}
${read('buddy.css')}
</style></head>
<body class="desktop-buddy">${sprites()}<script>${js}</script>
<!-- ${license.replaceAll('--','—')} -->
</body></html>`;
 if((html.match(/<\/script>/gi)||[]).length!==1)throw Error('Unexpected script boundary');
 return html;
}
if(require.main===module){
 const out=path.resolve(__dirname,'../dist/site');
 fs.mkdirSync(out,{recursive:true});
 Promise.all([require('./painted.cjs').prepare(),require('./cels.cjs').prepareBrowser()]).then(()=>fs.writeFileSync(path.join(out,'companion.html'),documentPage()));
}
module.exports={engine,documentPage};
