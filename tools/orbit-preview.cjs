'use strict';
// A standalone, offline audition of the same illustrated gestures and WAVs.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const sharp=require('sharp');
const lucide=require('lucide');
const {emblem,license}=require('../ui/art.cjs');
const {pathFor}=require('./cels.cjs');
const {packs}=require('../pet/catalog.cjs');
const {pose}=require('../pet/moves.cjs');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const actions=packs.flatMap(pack=>pack.actions);
const cues=[
  ['welcome',39,'Hand','挥手报到','群星，来打个招呼吧。','嗨，群星来报到！今天也一起写代码吧。'],
  ['pat',0,'HandHeart','摸摸头','可以摸摸你的龙角吗？','可以呀。再往左一点，那里最舒服啦。'],
  ['bubble',15,'Bubbles','奶茶泡泡','休息一下，喝杯奶茶？','咕噜，咕噜……最后一颗珍珠是你的。'],
  ['flutter',38,'Feather','展翼飞行','能带我飞一圈吗？','抓紧我的披风，我们去追那颗流星！'],
  ['land',40,'Footprints','轻轻落地','准备好降落了吗？','稳稳落地。来，击个掌！'],
  ['purr',18,'MoonStar','抱星小憩','困了就靠着我睡一会儿。','让我再抱一会儿星星，就五分钟……'],
  ['stardust',52,'WandSparkles','星光魔法','想看你的星光魔法！','伸出手，接住这颗会发光的小星星。'],
  ['choose',43,'Keyboard','敲敲键盘','来，陪我敲两行代码。','哒哒哒，第一行留给你。']
];
function icon(name){
  assert(Array.isArray(lucide[name]),name);
  const paths=lucide[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs)
    .map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+paths+'</svg>';
}
function waveform(wav){
  assert.equal(wav.toString('ascii',8,16),'WAVEfmt ');
  assert.equal(wav.toString('ascii',36,40),'data');
  assert.deepEqual([20,22,34].map(offset=>wav.readUInt16LE(offset)),[1,1,16]);
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  const samples=(wav.length-44)/2;
  const peaks=Array.from({length:72},(_,i)=>{
    let peak=0;
    for(let n=Math.floor(i*samples/72);n<Math.floor((i+1)*samples/72);n++){
      peak=Math.max(peak,Math.abs(wav.readInt16LE(44+2*n)));
    }
    return peak;
  });
  const max=Math.max(...peaks);
  assert(max>0);
  return {seconds:(samples/24000).toFixed(2),bars:peaks.map(n=>Math.round(3+31*Math.sqrt(n/max)))};
}
async function sample([key,id,glyph,label,ask,reply]){
  const wav=fs.readFileSync(path.join(root,'sounds',key+'.wav'));
  const sheet=await sharp(pathFor(id)).resize(672,728).webp({quality:89,smartSubsample:true,alphaQuality:100,effort:5}).toBuffer();
  // Sample the production animation clock at a multiple of all four cycles.
  const poses=Array.from({length:72},(_,i)=>{
    const {frame,x,y}=pose(Math.floor(id/9),id%9,i/72);
    return [frame,Math.round(x*100),Math.round(y*100)];
  });
  assert.equal(new Set(poses.map(p=>p[0])).size,4);
  return {key,label,ask,reply,action:actions[id][0],duration:actions[id][1],width:pose(Math.floor(id/9),id%9,0).w,
    poses,...waveform(wav),sheet:'data:image/webp;base64,'+sheet.toString('base64'),wav:'data:audio/wav;base64,'+wav.toString('base64')};
}
async function build(){
  const art=await sharp(path.join(root,'artwork/moonrise.png')).webp({quality:93,smartSubsample:true,effort:5}).toBuffer();
  const styles=read('wallpaper/moonrise.css').replaceAll('__ART__','url("data:image/webp;base64,'+art.toString('base64')+'")')
    .replaceAll('__SHADE__','.28').replaceAll('__HOME__','.02').split('/* QX_ORBIT */');
  assert.equal(styles.length,2,'Missing star rail stylesheet');
  const tracks=await Promise.all(cues.map(sample));
  const rows=tracks.map(({key,label,seconds},i)=>
    '<button type="button" data-track="'+i+'" data-sound="'+key+'" aria-label="试听'+label+'"'+(i?'':' aria-current="page"')+'>'+
      '<span>'+icon(cues[i][2])+'</span><span>'+label+'</span><time>'+seconds+'s</time></button>'
  ).join('\n');
  const values={BASE:styles[0],ORBIT:styles[1],EMBLEM:emblem,ROWS:rows,
    TRACKS:JSON.stringify(tracks).replaceAll('<','\\u003c'),LICENSE:license.replaceAll('--','—')};
  let html=read('ui/orbit-preview.html').replace(/@@(\w+)@@/g,(_,token)=>{
    if(token.startsWith('i_'))return icon(token.slice(2));
    assert(Object.hasOwn(values,token),'Unknown placeholder '+token);
    return values[token];
  });
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  const hash=createHash('sha256').update(scripts[0][1].replace(/\r\n?/g,'\n')).digest('base64');
  html=html.replace('%%SCRIPT_HASH%%',hash);
  assert(!/@@\w+@@|__ART__|__SHADE__|__HOME__|%%SCRIPT_HASH%%/.test(html));
  const file=path.join(root,'dist/Qunxing-Star-Preview.html');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,html);
  console.log(path.relative(root,file),Buffer.byteLength(html),'bytes,',tracks.length,'interactive sounds');
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1});
