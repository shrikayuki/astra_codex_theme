// The ZIP is assembled entirely in this page. Only fixed catalogue indices
// reach the illustrated player. No file permissions and no external requests.
const {tracks,packs:nativePacks,suggested}=loadModule('catalog');
const {petArt,illustration}=loadModule('painted');
const packs=[...nativePacks,petArt],artOffset=nativePacks.length*9;
const {pose}=loadModule('moves');
const {svg,rig}=loadModule('model');
const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"></use></svg>';
const titles=packs.flatMap(p=>p.actions.map(a=>a[0]));
const asPack=n=>Math.floor(n/9),asRow=n=>n%9;
const valid=n=>Number.isInteger(n)&&n>=0&&n<titles.length;
function thumbnail(el,n){
  el.style.setProperty('--x',String(asPack(n)));
  el.style.setProperty('--y',String(asRow(n)));
}
const prefs={
 get:(k,fallback)=>{try{return JSON.parse(localStorage.getItem('qunxing:room:'+k))??fallback}catch{return fallback}},
 set:(k,v)=>{try{localStorage.setItem('qunxing:room:'+k,JSON.stringify(v))}catch{}}
};
function saveFile(blob,name){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=name;
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function bitmap(canvas,mime,quality=1){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Cannot encode image')),mime,quality));
}
async function paint(data){
 const img=new Image();
 const url=URL.createObjectURL(new Blob([data],{type:'image/svg+xml;charset=utf-8'}));
 try{
   await new Promise((resolve,reject)=>{
     img.onload=resolve;img.onerror=()=>reject(Error('Cannot render drawing'));img.src=url;
   });
   return img;
 }finally{URL.revokeObjectURL(url)}
}
async function artImage(row,t){
 const picture=getPortrait(row);
 await picture.decode();
 const code=illustration(row,t,'<image width="132" height="176" xlink:href="'+portraitURLs[row]+'"/>');
 return paint('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1152" height="1248" viewBox="-672 -100 1344 1456" stroke-linecap="round" stroke-linejoin="round">'+code+'</svg>');
}
async function savePhoto(v,id){
 const canvas=document.createElement('canvas');
 canvas.width=1152;canvas.height=1248;
 const context=canvas.getContext('2d');
 context.drawImage(id>=artOffset?await artImage(asRow(id),v.t):await paint(svg(v,1152,'',sheetURLs[id])),0,0);
 saveFile(await bitmap(canvas,'image/png'),`群星-${titles[id]}.png`);
}
function setupMixer($,$$,preview,toast){
 const dialog=$('#mixer');
 let mapping=prefs.get('mapping',suggested.slice());
 if(!Array.isArray(mapping)||mapping.length!==9||!mapping.every(valid))mapping=suggested.slice();
 const slotMenus=$$('[data-slot]');
 const progress=$('.meter progress'),status=$('.meter span'),start=$('#export');
 let working=false;
 function refresh(){
  slotMenus.forEach((el,r)=>{
    el.value=String(mapping[r]);
    thumbnail(el.parentElement.querySelector('.thumb'),mapping[r]);
    el.parentElement.querySelector('button').title='预览「'+titles[mapping[r]]+'」';
  });
 }
 function update(){
  $('.meter').hidden=true;
  refresh();
  prefs.set('mapping',mapping);
 }
 slotMenus.forEach((el,r)=>{
  el.innerHTML=packs.map((p,k)=>`<optgroup label="${p.name}">${p.actions.map(([title],j)=>`<option value="${9*k+j}">${p.name} · ${title}</option>`).join('')}</optgroup>`).join('');
  el.addEventListener('change',()=>{mapping[r]=Number(el.value);update()});
 });
 $$('.peek').forEach(b=>b.onclick=()=>{dialog.close();preview(mapping[Number(b.dataset.peek)])});
 $('#reset').onclick=()=>{mapping=suggested.slice();update();toast('已恢复推荐动作')};
 $('#mix').onclick=()=>{refresh();dialog.showModal()};
 function lock(on){
  working=on;
  [...slotMenus,...$$('.peek'),$('#reset'),start].forEach(el=>el.disabled=on);
  start.innerHTML=on?'正在绘制…':icon('Download')+'导出混搭包';
 }
 start.onclick=async()=>{
   if(working)return;
   lock(true);$('.meter').hidden=false;
   progress.value=0;status.textContent='准备绘制精灵图…';
   try{
    const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1872;
    const ctx=canvas.getContext('2d',{alpha:true});
    const tile=document.createElement('canvas');tile.width=576;tile.height=624;tile.dataset.clean='true';
    let render;
    try{render=createSurface(document,tile)}catch{}
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    // Resample each action at the receiving row's supported frame count.
    for(let row=0;row<9;row++){
      const chosen=mapping[row],count=tracks[row].length-1;
      for(let col=0;col<count;col++){
        const k=asRow(chosen),t=col/count;
        let image=tile;
        if(chosen>=artOffset){
          if(render){
            const src=getPortrait(k);
            if(!src.complete||!src.naturalWidth)await src.decode();
            render(illustration(k,t),src);
          }else image=await artImage(k,t);
        }else{
          const v=pose(asPack(chosen),k,t,count);
          if(render){
            const src=getSheet(v.id);
            if(!src.complete||!src.naturalWidth)await src.decode();
            render(rig(v),src);
          }else image=await paint(svg(v,576,'',sheetURLs[v.id]));
        }
        ctx.drawImage(image,192*col,208*row,192,208);
        progress.value++;
      }
      status.textContent=`已完成 ${progress.value} / 57 帧 · ${titles[chosen]}`;
      await new Promise(r=>setTimeout(r,8));
    }
    const texture=await bitmap(canvas,'image/webp',.99);
    const ext=texture.type==='image/webp'?'webp':'png';
    if(texture.size>20*1024*1024||texture.size<10240)throw Error('Unexpected sheet size');
    const manifest={id:'qunxing-mix',displayName:'群星 · 混搭',
      description:mapping.map(n=>titles[n]).join('、')+'。',spritesheetPath:'spritesheet.'+ext};
    const archive=new JSZip();
    archive.file('qunxing-mix/pet.json',JSON.stringify(manifest,null,2)+'\n',{createFolders:false});
    archive.file('qunxing-mix/'+manifest.spritesheetPath,texture,{createFolders:false});
    const blob=await archive.generateAsync({type:'blob',compression:'STORE'});
    saveFile(blob,'Qunxing-Mix.zip');
    status.textContent='已导出 Qunxing-Mix.zip。解压后把 qunxing-mix 放入 pets。';
    if(!dialog.open)toast('混搭桌宠已导出');
   }catch(error){
    status.textContent='浏览器没能生成精灵图。请用较新版本的 Chrome、Edge 或 Safari 重试。';
    console.warn(error);
   }finally{lock(false)}
 };
}
