'use strict';
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const shell=require('../ui/room/shell.cjs');
const {pose}=require('../pet/moves.cjs');
const {raster,fingerprint}=require('./mochi.cjs');
const cels=require('./cels.cjs');
const {createHash}=require('node:crypto');
function artData(){
 const originals=require('./painted.cjs').assets();
 return `const portraitURLs=${JSON.stringify(originals)};
 const sheetURLs=${JSON.stringify(cels.assets())};`;
}
function runtime(includeZip=true){
 const modules=['draw','painted','model','catalog','moves','shuffle'];
 const table=modules.map(name=>JSON.stringify(name)+':function(module,require){\n'+read('pet/'+name+'.cjs')+'\n}').join(',\n');
 const jszip=fs.readFileSync(require.resolve('jszip/dist/jszip.min.js'),'utf8');
 const license=fs.readFileSync(path.resolve(path.dirname(require.resolve('jszip')),'../LICENSE.markdown'),'utf8').split('GPL version 3')[0];
 return (includeZip?'/* '+license.replaceAll('*/','* /')+' */\n'+jszip+'\n':'')+
 `${artData()}
 const lib={${table}};
 const memo=new Map();
 function loadModule(key){
   const name=key.replace(/^\\.\\//,'').replace(/\\.cjs$/,'');
   if(!memo.has(name)){
     const m={exports:{}};
     lib[name](m,loadModule);
     memo.set(name,m.exports);
   }
   return memo.get(name);
 }`;
}
async function atlas(){
 const moments=[
  0,.1,.29,.005,.442,.2,.39,.05,.023,
  .24,.1,.24,.58,.32,.445,.35,.16,.683,
  .052,.85,.115,.48,.472,.266,.925,.145,.912,
  .06,.195,.04,.02,.39,.255,.121,.05,.076,
  .12,.16,.375,.165,.5,.36,.071,.095,.23,
  .49,.21,.455,.15,.43,.17,.24,.64,.39
 ];
 const poses=moments.map((t,j)=>pose(Math.floor(j/9),j%9,t));
 const {paintedRaster,assets}=require('./painted.cjs');
 const key=createHash('sha256').update(fingerprint()).update(JSON.stringify(poses)).update(assets().join('')).update(read('pet/painted.cjs')).digest('hex').slice(0,16);
 const file=path.join(root,'.cache/moe','thumbs-'+key+'.webp');
 if(fs.existsSync(file))return fs.readFileSync(file).toString('base64');
 const tiles=[];
 for(let j=0;j<moments.length+9;j++){
   const image=j<moments.length?await raster(poses[j]):await paintedRaster(j%9,.21);
   const input=await image.png().toBuffer();
   tiles.push({input,top:j%9*208,left:Math.floor(j/9)*192});
 }
 const data=await sharp({create:{width:1344,height:1872,channels:4,background:'#0000'}})
  .composite(tiles).webp({quality:91,effort:5,alphaQuality:100}).toBuffer();
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,data);
 return data.toString('base64');
}
async function buildRoom(){
 await Promise.all([require('./painted.cjs').prepare(),cels.prepareBrowser()]);
 const args={css:read('ui/room/play.css'),custom:read('ui/room/custom.js'),script:[read('ui/room/canvas.js'),read('ui/room/play.js')].join('\n\n'),bundle:runtime(),thumbs:await atlas()};
 const html=shell(args);
 if((html.match(/<\/script>/gi)||[]).length!==1)throw Error('Unsafe embedded script boundary');
 return html;
}
if(require.main===module)buildRoom().then(html=>{
 fs.mkdirSync(path.join(root,'dist/site'),{recursive:true});
 fs.writeFileSync(path.join(root,'dist/site/qunxing.html'),html);console.log('Built qunxing.html',html.length);
}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={buildRoom,runtime,artData};
