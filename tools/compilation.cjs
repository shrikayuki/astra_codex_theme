'use strict';
// npm run demo • 54 animated gestures by state, then the nine original portraits.
const fs=require('node:fs');
const path=require('node:path');
const {spawn,execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {pipeline}=require('node:stream/promises');
const sharp=require('sharp');
const {pages,stage,render,W,H,FPS,out}=require('./reel.cjs');

const count=pages.reduce((sum,p)=>sum+p.frames,0);
const target=out('Qunxing-Showcase.mp4');
const fade=4;
function dissolve(previous,frame,k){
  const mix=Math.round(128-128*Math.cos(Math.PI*(k+1)/(fade+1)));
  for(let i=0;i<frame.length;i++)frame[i]=(previous[i]*(256-mix)+frame[i]*mix+128)>>8;
}
async function* frames(){
  let last,total=0;
  for(const [index,scene] of pages.entries()){
    const current=await stage(scene);
    for(let n=0;n<scene.frames;n++){
      const frame=await render(current,n);
      if(last&&n<fade)dissolve(last,frame,n);
      if(n===scene.frames-1)last=frame;
      yield frame;
      total++;
    }
    console.log('Group',index+1,'/',pages.length,scene.items.map(p=>p.action[0]).join('、'),'·',total,'/',count);
  }
}
async function verify(file){
  const args=['-v','error','-select_streams','v:0','-show_entries',
    'stream=width,height,pix_fmt,nb_frames,codec_name,duration','-of','json',file];
  const {stdout}=await promisify(execFile)('ffprobe',args);
  const [s]=JSON.parse(stdout).streams;
  if(!s||s.width!==W||s.height!==H||s.codec_name!=='h264'||s.pix_fmt!=='yuv420p'
    ||Number(s.nb_frames)!==count||Math.abs(Number(s.duration)-count/FPS)>.01)
    throw Error('Unexpected MP4 format or duration: '+stdout);
}
async function run(){
  sharp.concurrency(1);
  sharp.cache({memory:48,items:64,files:0});
  fs.mkdirSync(path.dirname(target),{recursive:true});
  if(process.argv.includes('--still')){
    const first=await stage(pages[0]);
    await sharp(await render(first,3),{raw:first.raw}).png().toFile(out('Qunxing-Showcase.png'));
    return;
  }
  const temporary=out('Qunxing-Showcase.'+process.pid+'.part.mp4');
  const ffmpeg=spawn('ffmpeg',[
    '-nostdin','-loglevel','error','-y','-filter_threads','1',
    '-f','rawvideo','-pixel_format','rgb24','-video_size',W+'x'+H,'-framerate',String(FPS),'-i','pipe:0',
    '-an','-vf','scale=out_color_matrix=bt709:out_range=tv','-c:v','libx264','-threads','1',
    '-crf','19','-preset','fast','-tune','animation','-pix_fmt','yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
    '-movflags','+faststart','-metadata','title=群星 · Codex 龙娘桌宠',temporary
  ],{stdio:['pipe','ignore','inherit']});
  const done=new Promise((resolve,reject)=>{
    ffmpeg.once('error',reject);
    ffmpeg.once('close',code=>code===0?resolve():reject(Error('FFmpeg exited with '+code)));
  });
  try{
    await Promise.all([done,pipeline(frames(),ffmpeg.stdin)]);
    await verify(temporary);
    fs.renameSync(temporary,target);
    console.log(path.basename(target),W+'×'+H,count+' frames',count/FPS+'s');
  }finally{
    if(ffmpeg.exitCode===null)ffmpeg.kill();
    if(fs.existsSync(temporary))fs.unlinkSync(temporary);
  }
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1});
