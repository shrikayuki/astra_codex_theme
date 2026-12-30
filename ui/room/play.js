function room(win,mini,initial){
 const doc=win.document;
 const $=s=>doc.querySelector(s),$$=s=>Array.from(doc.querySelectorAll(s));
 const root=doc.documentElement;
 const reduced=win.matchMedia('(prefers-reduced-motion:reduce)');
 const tools={play:$('#play'),next:$('#next'),prev:$('#previous'),auto:$('#auto'),sprite:$('#live'),rate:$('#native')};
 const offline=win.location.protocol==='file:'||root.hasAttribute('data-local-kit');
 let current=valid(initial)?initial:36,paused=reduced.matches,auto=false,exact=false;
 let ms=0,session=0,stamp=0,frame=-1,request=0,toastTimer=0,patTime=-1;
 let currentPose,currentId,miniWindow=null,closed=false,dialogOpen=false;
 const step=1000/24; // Animate lighting and travel at 24 fps between key poses.
 let scene=null,portraits=null,previousPack=current<artOffset?asPack(current):4;
 const character=$('#pat');
 const existing=character.querySelector('canvas');
 if(existing)existing.remove();
 const canvas=doc.createElement('canvas');
 const defaultSvg=character.querySelector('svg');
 defaultSvg.style.display='';
 canvas.setAttribute('aria-hidden','true');canvas.className='screen';canvas.dataset.clean='true';canvas.hidden=true;
 character.append(canvas);
 function setupSurface(){
   const ideal=character.clientWidth*Math.max(1.15,win.devicePixelRatio||1);
   const w=Math.min(624,Math.max(mini?240:336,12*Math.round(ideal/12)));
   if(canvas.width===w&&scene)return;
   canvas.width=w;canvas.height=w*13/12;
   portraits?.cancel();
   try{scene=createSurface(doc,canvas);portraits=scene?portraitRenderer(canvas,scene):null}catch{scene=null}
   canvas.hidden=!scene;
   defaultSvg.style.display=scene?'none':'';
 }
 const storageSky=prefs.get('sky','day');
 root.dataset.sky=storageSky==='night'?'night':'day';
 doc.body.classList.toggle('mini',mini);
 setupSurface();
 if(mini)doc.title='群星 · 小窗';
 function toast(message){
   const box=$('.toast');
   ($('dialog[open]')||doc.body).append(box);
   box.hidden=false;box.textContent=message;
   win.clearTimeout(toastTimer);toastTimer=win.setTimeout(()=>{box.hidden=true},2600);
 }
 function tool(b,title,symbol){
   b.title=title;b.setAttribute('aria-label',title);
   if(symbol)b.innerHTML=icon(symbol);
 }
 function sun(){
   const dark=root.dataset.sky==='night';
   tool($('#light'),dark?'切换到日光':'切换到夜空',dark?'Sun':'Moon');
 }
 function setRate(){
   tools.rate.setAttribute('aria-pressed',String(exact));
   frame=-1;
 }
 function updateHeader(){
   const k=asPack(current),r=asRow(current);
   const [title,,line]=packs[k].actions[r];
   root.dataset.pack=String(k);root.dataset.action=String(current);
   const painting=current>=artOffset;
   if(!painting)previousPack=k;
   $('#native-sets').hidden=painting;
   $('#art-note').hidden=!painting;
   $('#animated').setAttribute('aria-pressed',String(!painting));
   $('#painted').setAttribute('aria-pressed',String(painting));
   $$('[data-flavour]').forEach((b,j)=>b.setAttribute('aria-pressed',String(k===Number(b.dataset.flavour))));
   $$('[data-pose]').forEach((b,j)=>{
      const name=packs[k].actions[j][0];
      b.setAttribute('aria-pressed',String(r===j));
      b.title=name+' · '+tracks[j][0];
      b.querySelector('.name').textContent=name;
      thumbnail(b.querySelector('.thumb'),9*k+j);
   });
   $('#act').textContent=title;$('#state').textContent=tracks[r][0];
   $('#speech span').textContent=line;
   tools.auto.setAttribute('aria-checked',String(auto));
   tool(tools.play,paused?'播放':'暂停',paused?'Play':'Pause');
   setRate();
 }
 function draw(force=false){
   if(closed)return;
   const id=patTime>=0?(current>=artOffset?artOffset+4:46):current;
   const k=asPack(id),r=asRow(id),action=packs[k].actions[r];
   let u,key;
   if(patTime>=0){
      u=reduced.matches?0:(.92+patTime/3600)%1;
      key=90000+Math.floor(patTime/step);
   }else if(exact){
      const times=tracks[r].slice(1);
      const total=times.reduce((a,b)=>a+b,0);
      let local=ms%total,c=0;
      while(c<times.length-1&&local>=times[c])local-=times[c++];
      u=c/times.length;key=id*1000+c;
   }else{
      u=ms/action[1]%1;key=id*1000+Math.floor(ms%action[1]/step);
   }
   if(!force&&frame===key)return;
   frame=key;currentId=id;
   if(id>=artOffset){
     currentPose={t:u};
     if(scene){portraits.draw(r,u);return}
     tools.sprite.innerHTML=illustration(r,u,'<image href="'+portraitURLs[r]+'" width="132" height="176"/>');
     return;
   }
   currentPose=pose(k,r,u,exact&&patTime<0?tracks[r].length-1:0);
   if(scene){
     try{portraits.drawMove(currentPose);return}
     catch(err){console.warn(err);scene=null;canvas.hidden=true;defaultSvg.style.display=''}
   }
   tools.sprite.innerHTML=rig(currentPose,sheetURLs[id]);
 }
 function needsFrame(){
   return !closed&&!doc.hidden&&!dialogOpen&&(!paused||patTime>=0);
 }
 function animate(now){
   request=0;
   if(!needsFrame())return;
   const dt=stamp?Math.min(250,now-stamp):0;
   stamp=now;
   if(patTime>=0){
     patTime+=dt;
     if(patTime>=(reduced.matches?1200:1910)){
       patTime=-1;frame=-1;$('#speech span').textContent=packs[asPack(current)].actions[asRow(current)][2];
     }
   }else{
     ms+=dt;session+=dt;
     const r=asRow(current);
     const duration=exact?tracks[r].slice(1).reduce((a,b)=>a+b):packs[asPack(current)].actions[r][1];
     if(auto&&session>=duration*Math.ceil(3050/duration)){
       current=advance(1);ms=0;session=0;updateHeader();
     }
   }
   draw();
   if(needsFrame())request=win.requestAnimationFrame(animate);
 }
 function restart(){
   if(request)win.cancelAnimationFrame(request);
   stamp=0;request=0;draw(true);
   if(needsFrame())request=win.requestAnimationFrame(animate);
 }
 function choose(id,manual=true){
   if(!valid(id))return;
   current=id;ms=0;session=0;patTime=-1;
   if(manual){paused=reduced.matches&&paused;auto=false}
   updateHeader();restart();
 }
 function advance(dir){
   return current>=artOffset?artOffset+(current-artOffset+dir+9)%9:(current+dir+artOffset)%artOffset;
 }
 function shift(dir){choose(advance(dir))}
 function pause(){
   paused=!paused;patTime=-1;
   if(paused)auto=false;
   updateHeader();restart();
 }
 function pet(){
   patTime=0;$('#speech span').textContent=['嘿嘿，再摸一下～','蹭蹭你的手心。','最喜欢你啦！','我还可以再乖一点。'][Math.floor(Math.random()*4)];
   if(!reduced.matches){
     const layer=$('.confetti'),width=layer.clientWidth,height=layer.clientHeight;
     layer.replaceChildren();
     for(let k=0;k<12;k++){
       const shape=doc.createElementNS('http://www.w3.org/2000/svg','svg');
       shape.setAttribute('class','icon');
       shape.innerHTML='<use href="#i-'+(k%3?'Heart':'Sparkles')+'"></use>';
       shape.style.setProperty('--dx',((k%2?1:-1)*width*(.16+Math.random()*.30))+'px');
       shape.style.setProperty('--dy',(-height*(.13+Math.random()*.33))+'px');
       shape.style.setProperty('--turn',(Math.random()*95-47)+'deg');
       shape.style.setProperty('--sz',String(.7+.54*Math.random()));
       shape.style.setProperty('--fill',['#ff9fc9','#ffdf9b','#f5abd7'][k%3]);
       shape.style.animationDelay=(k*.026)+'s';
       shape.addEventListener('animationend',()=>shape.remove(),{once:true});
       layer.append(shape);
     }
   }
   restart();
 }
 function freezeForDialog(){
   dialogOpen=!!$('dialog[open]');
   if(!dialogOpen)restart();
 }
 async function pocket(){
   if(miniWindow&&!miniWindow.closed){miniWindow.focus();return}
   // Document PiP yields an actual always-on-top Chromium window. Other
   // browsers can still show a regular small, independent offline window.
   if(win.documentPictureInPicture?.requestWindow&&win.top===win){
     try{
       const w=await win.documentPictureInPicture.requestWindow({width:306,height:368});
       const page=w.document;
       page.documentElement.lang='zh-CN';
       page.head.append(page.importNode($('style'),true));
       for(const el of doc.body.children){
         if(el.tagName!=='SCRIPT')page.body.append(page.importNode(el,true));
       }
       page.querySelector('.confetti').replaceChildren();
       room(w,true,current);
       miniWindow=w;return;
     }catch{ /* A browser may block PiP for a file URL or managed origin. */ }
   }
   const url=new URL(win.location.href);
   url.hash='pocket-'+current;
   const w=win.open(url.href,'_blank','popup,width=306,height=368');
   if(w){miniWindow=w;toast('已打开普通小窗，可拖到屏幕一角')}
   else toast('浏览器拦截了新窗口，请允许此页打开小窗。');
 }
 async function copyPath(b){
   const el=b.parentElement.querySelector('code'),value=el.textContent;
   try{
     if(!win.navigator.clipboard?.writeText)throw Error();
     await win.navigator.clipboard.writeText(value);toast('已复制桌宠目录');
   }catch{
     const sel=win.getSelection(),range=doc.createRange();
     range.selectNodeContents(el);sel.removeAllRanges();sel.addRange(range);
     toast('已选中路径，请按 Ctrl 或 ⌘ + C 复制');
   }
 }
 $('#light').onclick=()=>{
   root.dataset.sky=root.dataset.sky==='day'?'night':'day';
   prefs.set('sky',root.dataset.sky);sun();
 };
 tools.play.onclick=pause;
 tools.next.onclick=()=>shift(1);tools.prev.onclick=()=>shift(-1);
 tools.auto.onclick=()=>{
   auto=!auto;session=0;
   if(auto){paused=false;ms=0}
   updateHeader();restart();
 };
 tools.rate.onclick=()=>{
   exact=!exact;ms=0;session=0;patTime=-1;
   updateHeader();restart();toast(exact?'按 Codex 的帧数和时长循环播放':'已切换到流畅预览');
 };
 $('#pat').onclick=pet;
 $('#random').onclick=()=>shift(1+Math.floor(Math.random()*((current>=artOffset?9:artOffset)-1)));
 $('#painted').onclick=()=>{if(current<artOffset)choose(artOffset+asRow(current))};
 $('#animated').onclick=()=>{if(current>=artOffset)choose(9*previousPack+asRow(current))};
 $$('[data-pose]').forEach((b,j)=>b.onclick=()=>choose(asPack(current)*9+j));
 $$('[data-flavour]').forEach((b,j)=>b.onclick=()=>choose(Number(b.dataset.flavour)*9));
 $('#photo').onclick=async evt=>{
   const b=evt.currentTarget;b.disabled=true;
   try{await savePhoto(currentPose,currentId);toast('已保存透明 PNG 贴纸')}
   catch{toast('当前浏览器未能保存贴纸，请换用 Chrome 或 Edge。')}
   finally{b.disabled=false}
 };
 $('#pocket').onclick=pocket;
 $('#help').onclick=()=>$('#instructions').showModal();
 $('#got-it').onclick=()=>$('#instructions').close();
 [$('#copyWin'),$('#copyMac')].forEach(b=>b.onclick=()=>copyPath(b));
 if(offline){
   $('#download-all').hidden=true;$('#got-it').hidden=false;
   const all=$('#all');
   all.removeAttribute('download');all.removeAttribute('href');all.tabIndex=0;all.setAttribute('role','button');
   all.innerHTML=icon('Camera')+'<span>保存贴纸</span>';
   all.onclick=()=>$('#photo').click();
   all.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();all.click()}};
 }
 $$('dialog').forEach(d=>{
   d.querySelector('.close').onclick=()=>d.close();
   d.addEventListener('click',e=>{
     if(e.target!==d)return;
     const b=d.getBoundingClientRect();
     if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)d.close();
   });
   new win.MutationObserver(freezeForDialog).observe(d,{attributes:true,attributeFilter:['open']});
 });
 if(!mini)setupMixer($,$$,n=>choose(n),toast);
 doc.addEventListener('keydown',ev=>{
   if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.defaultPrevented||$('dialog[open]')||/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName))return;
   if(ev.key==='ArrowLeft'){ev.preventDefault();shift(-1)}
   else if(ev.key==='ArrowRight'){ev.preventDefault();shift(1)}
   else if(ev.code==='Space'&&!ev.target.closest('button,a')){ev.preventDefault();pause()}
   else if(ev.key.toLowerCase()==='m')pet();
 });
 doc.addEventListener('visibilitychange',restart);
 let resizeToken;
 win.addEventListener('resize',()=>{
   win.clearTimeout(resizeToken);
   resizeToken=win.setTimeout(()=>{if(!closed){setupSurface();restart()}},130);
 });
 reduced.addEventListener('change',e=>{
   if(e.matches){paused=true;auto=false;patTime=-1;updateHeader();restart()}
 });
 win.addEventListener('pagehide',()=>{
   closed=true;
   if(request)win.cancelAnimationFrame(request);
 });
 win.addEventListener('pageshow',()=>{if(closed){closed=false;restart()}});
 sun();updateHeader();restart();
}
const start=location.hash.match(/^#(action|art|pocket)-(\d{1,2})$/);
const actionId=start?Number(start[2])+(start[1]==='art'?artOffset:0):36;
room(window,start?.[1]==='pocket',actionId);
