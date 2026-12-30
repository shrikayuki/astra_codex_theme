// Effects in this file apply to the launcher. The native Codex theme strings
// stay byte-identical to the files included in the desktop theme package.
studio=(()=>{
  const root=document.documentElement,local=$('#local-scene');
  const modes={full:'流畅',balanced:'省电',still:'静止'};
  const defaults={
    nebula:{light:100,glass:69,frost:21,material:'星云晶体'},
    rose:{light:98,glass:74,frost:28,material:'暮色丝绒'},
    aurora:{light:105,glass:64,frost:16,material:'极光棱镜'},
    lunar:{light:113,glass:79,frost:24,material:'月白瓷光'}
  };
  const ranges=[
    ['light','SunMedium','壁纸亮度',45,130,'%'],
    ['glass','Layers','玻璃浓度',45,100,'%'],
    ['frost','Waves','背景模糊',0,40,' px']
  ];
  const currentValues=()=>{
    const source=prefs.get('glass-'+theme.id,{});
    return Object.fromEntries(ranges.map(([k,,,min,max])=>{
      const v=source[k];
      return [k,Number.isInteger(v)&&v>=min&&v<=max?v:defaults[theme.id][k]];
    }));
  };
  let values=currentValues();
  let motion=prefs.get('motion','full');
  if(typeof motion!=='string'||!Object.hasOwn(modes,motion))motion='full';
  let wall=null,inUse=false,busy=false,revision=0,unreadable=false;
  let pausedByBlur=false;
  function apply(){
    for(const [k,,,,,suffix] of ranges){
      const value=values[k];
      root.style.setProperty('--qx-'+k,value+suffix.trim());
      const control=$('#qx-'+k);
      if(control){
        control.value=String(value);
        control.style.setProperty('--value',100*(value-control.min)/(control.max-control.min)+'%');
        $('#qx-'+k+'-out').textContent=value+suffix;
      }
    }
  }
  function sync(){
    values=currentValues();apply();
  }
  function motionMode(){
    const level=reduce.matches?'still':motion;
    const stopped=document.hidden||pausedByBlur;
    root.dataset.motion=level;
    root.toggleAttribute('data-paused',stopped);
    const video=local.querySelector('video');
    if(video){
      if(stopped||!inUse||level!=='full')video.pause();
      else video.play().catch(()=>{ /* Some devices disable autoplay. A click can resume it. */ });
    }
    $$('[data-motion-mode]').forEach(button=>{
      button.disabled=reduce.matches;
      button.setAttribute('aria-pressed',String(level===button.dataset.motionMode));
    });
    const info=$('#motion-info');
    if(info)info.textContent=reduce.matches?'系统已开启「减少动态效果」，这里保持静止。':{
       full:'星光与流星开启，自选视频静音循环。切换到其他窗口时自动暂停。',
       balanced:'保留微弱星光，停用流星和视频播放，降低渲染开销。',
       still:'关闭背景动画，视频停在当前帧。'
    }[level];
  }
  function bindRanges(){
    for(const [k] of ranges)$('#qx-'+k).oninput=event=>{
      values[k]=event.target.valueAsNumber;
      prefs.set('glass-'+theme.id,values);apply();
    };
    $$('[data-motion-mode]').forEach(button=>button.onclick=()=>{
      motion=button.dataset.motionMode;
      prefs.set('motion',motion);motionMode();
    });
    $('#reset-glass').onclick=()=>{
      prefs.set('glass-'+theme.id,{});sync();
      notify('已恢复「'+theme.name+'」的光影设置。');
    };
    apply();motionMode();
  }
  function studioPanel(){
    const heading=defaults[theme.id].material;
    show('studio','光影设置','SlidersHorizontal',`
      <div class="qx-materials" role="group" aria-label="材质预设">
      ${colors.map(t=>`<button class="qx-card" data-theme-id="${t.id}" style="--tint:${t.accent};--tone:${t.surface}" aria-pressed="${t===theme}">
        <b>${t.name}</b><small>${defaults[t.id].material}</small>${t===theme?i('Check'):''}
      </button>`).join('')}
      </div>
      <div class="split-title"><h3>${heading}</h3>
        <button id="reset-glass" class="link">${i('RotateCw')}恢复默认</button>
      </div>
      <div class="qx-preview" aria-hidden="true">
        <div id="qx-plate"></div>
        <span>${i('Sparkles')} 群星 · ${theme.name}</span>
      </div>
      <div class="qx-ranges">
        ${ranges.map(([k,glyph,name,min,max])=>`<label for="qx-${k}">${i(glyph)}<span>${name}</span>
          <input type="range" min="${min}" max="${max}" id="qx-${k}" step="1">
          <output id="qx-${k}-out" for="qx-${k}"></output>
        </label>`).join('')}
      </div>
      <div class="split-title">
        <h3>背景动效</h3>
        <div class="seg qx-modes">${Object.entries(modes).map(([id,name])=>`<button data-motion-mode="${id}">${name}</button>`).join('')}</div>
      </div>
      <p class="small" id="motion-info"></p>
      <div class="qx-navline">
        <button data-open="gallery" class="sub-btn">${i('Images')}更换壁纸</button>
        <button data-open="palette" class="sub-btn">${i('Palette')}原生主题码</button>
        <button class="primary" data-action="close">完成</button>
      </div>
      <p class="small">光影设置随配色保存在本机，仅用于启动台。</p>`);
    const plate=$('#qx-plate');
    plate.dataset.image=inUse?'local':picture.id;
    plate.toggleAttribute('data-portrait',portrait(plate.dataset.image));
    if(inUse&&wall.video){
      // A single paused frame is enough to preview the chosen tint and blur.
      const canvas=document.createElement('canvas');
      canvas.width=600;canvas.height=160;
      const scale=Math.max(600/wall.media.videoWidth,160/wall.media.videoHeight);
      const w=wall.media.videoWidth*scale,h=wall.media.videoHeight*scale;
      canvas.getContext('2d').drawImage(wall.media,(600-w)/2,(160-h)/2,w,h);
      plate.append(canvas);
    }else plate.style.backgroundImage='url("'+(inUse?wall.url:'media/'+picture.id+'.webp')+'")';
    bindRanges();
  }

  // One explicitly chosen local file. A failed write never makes a temporary
  // preview unusable. Don't store paths, uploads, screenshots or task text.
  function storage(op,value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('qunxing-launcher',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('backgrounds');
      req.onblocked=()=>{
        req.onsuccess=()=>req.result.close();
        reject(Error('Storage unavailable'));
      };
      req.onerror=()=>reject(Error('Storage unavailable'));
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction('backgrounds',op==='get'?'readonly':'readwrite');
          const store=tx.objectStore('backgrounds');
          const run=op==='get'?store.get('current'):op==='put'?store.put(value,'current'):store.delete('current');
          tx.oncomplete=()=>resolve(run.result);
          tx.onabort=()=>reject(tx.error);
        }catch(error){reject(error)}
        finally{db.close()}
      };
    });
  }
  async function readWall(file){
    if(!(file instanceof Blob)||!file.size||file.size>128*1024*1024)throw Error('请选择不超过 128 MB 的图片或视频。');
    // Restrict to raster images and browser-decoded local movies. Never render
    // user-supplied HTML, SVG or arbitrary file names as document markup.
    const head=new Uint8Array(await file.slice(0,32).arrayBuffer());
    const chars=String.fromCharCode(...head);
    const types={
      'image/png':chars.startsWith('\x89PNG\r\n\x1a\n'),
      'image/jpeg':chars.startsWith('\xff\xd8\xff'),
      'image/webp':chars.startsWith('RIFF')&&chars.slice(8,12)==='WEBP',
      'video/mp4':chars.slice(4,8)==='ftyp',
      'video/webm':chars.startsWith('\x1aE\xdf\xa3')
    };
    if(!Object.hasOwn(types,file.type)||!types[file.type])throw Error('请选择 JPG、PNG、WebP、MP4 或 WebM 文件。');
    const url=URL.createObjectURL(file);
    const video=file.type.startsWith('video/');
    const media=document.createElement(video?'video':'img');
    if(video){media.preload='auto';media.muted=true;media.loop=true;media.playsInline=true}
    else media.alt='';
    const release=()=>{
      if(video)media.pause();
      media.removeAttribute('src');if(video)media.load();
      media.remove();URL.revokeObjectURL(url);
    };
    try{
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>finish(false),18000);
        function finish(ok){
          clearTimeout(timer);
          media.onerror=media.onload=media.onloadeddata=null;
          if(ok)resolve();else reject(Error('无法解码此文件，请使用其他图片或视频格式。'));
        }
        if(video)media.onloadeddata=()=>finish(true);
        else media.onload=()=>finish(true);
        media.onerror=()=>finish(false);
        media.src=url;
      });
      const w=video?media.videoWidth:media.naturalWidth,h=video?media.videoHeight:media.naturalHeight;
      if(!w||!h||w*h>4096*8192)throw Error('请选择 3355 万像素以内的壁纸。');
      const name=typeof file.name==='string'?file.name:'自选壁纸';
      return {media,video,url,name,w,h,release};
    }catch(error){release();throw error}
  }
  function activate(want){
    inUse=Boolean(want&&wall);
    $('#wall').hidden=inUse;
    local.hidden=!inUse;
    if(inUse)local.replaceChildren(wall.media);
    showScene(inUse?'local':picture.id);
    motionMode();
  }
  function useBuiltIn(){
    revision++;
    prefs.set('local-wall',false);
    activate(false);
  }
  function galleryControls(){
    const target=$('#user-wallpaper');
    if(!target)return;
    target.innerHTML=`<div class="qx-file">
      <div class="qx-file-heading"><div class="rows"><b>本地壁纸</b><small>JPG、PNG、WebP、MP4、WebM · 最大 128 MB</small></div>
        <button class="sub-btn" id="choose-local">${i('ImagePlus')}${busy?'读取中…':wall?'替换':'导入'}</button>
      </div>
      ${wall||unreadable?`<div class="qx-file-current">
        ${wall?`
        <div class="rows"><b title="${esc(wall.name)}">${esc(wall.name)}</b>
          <small>${wall.video?'视频':'图片'} · ${wall.w} × ${wall.h} · ${wall.saved?'已保存在本机':'本次预览'}</small>
        </div>
        <button class="sub-btn" id="use-local" aria-pressed="${inUse}">${inUse?i('Check')+'当前背景':'设为背景'}</button>`:'<div class="rows"><b>本地壁纸无法读取</b><small>可以重新导入或移除副本</small></div>'}
        <button class="icon-btn" id="clear-local" title="移除本地壁纸" aria-label="移除本地壁纸">${i('Trash2')}</button>
      </div>`:''}
      <div class="qx-file-foot"><span>文件只保留在当前浏览器，可随时移除。</span>
        <button class="link" data-open="studio">${i('SlidersHorizontal')}光影设置</button>
      </div>
    </div>`;
    $('#choose-local').onclick=()=>$('#local-wall').click();
    if(wall){
      $('#use-local').onclick=()=>{
        prefs.set('local-wall',true);activate(true);dialog.close();
        notify('已应用自选壁纸。');
      };
    }
    if(wall||unreadable)$('#clear-local').onclick=clearLocal;
    if(busy)target.querySelectorAll('button').forEach(el=>el.disabled=true);
  }
  async function clearLocal(){
    if(busy||!(wall||unreadable))return;
    busy=true;galleryControls();
    let message;
    try{
      try{await storage('delete')}catch(error){if(wall?.saved||unreadable)throw error}
      useBuiltIn();
      wall?.release();wall=null;unreadable=false;
      message='已移除浏览器里的副本，原文件保留。';
    }catch{message='浏览器未能移除副本，请重试。'}
    finally{busy=false;if(sheetName==='gallery'&&dialog.open)gallery()}
    notify(message);
  }
  async function pickLocal(){
    const picker=$('#local-wall'),file=picker.files[0];
    picker.value='';
    if(!file||busy)return;
    busy=true;galleryControls();
    const ticket=++revision;
    let candidate;
    try{
      candidate=await readWall(file);
      if(ticket!==revision){candidate.release();return}
      try{await storage('put',file);candidate.saved=true}
      catch{
        if(wall?.saved||unreadable){
          candidate.release();notify('无法替换已保存的壁纸，请先释放浏览器存储空间。');return;
        }
      }
      wall?.release();wall=candidate;unreadable=false;
      if(ticket===revision){
        prefs.set('local-wall',!!candidate.saved);activate(true);
        if(sheetName==='gallery'&&dialog.open)dialog.close();
        const limited=wall.video&&root.dataset.motion!=='full';
        notify(!wall.saved?'本地存储不可用，本次预览有效。':limited?'已导入视频。将背景动效设为「流畅」即可播放。':'壁纸已保存在本机。');
      }else activate(false);
    }catch(error){notify(error.message||'无法读取文件。')}
    finally{busy=false;galleryControls()}
  }
  async function restore(){
    const ticket=revision;
    let stored;
    try{
      stored=await storage('get');
      if(!stored||busy||wall)return;
      const item=await readWall(stored);
      if(busy||wall){item.release();return}
      item.saved=true;wall=item;
      if(ticket===revision&&prefs.get('local-wall',false)===true)activate(true);
      if(sheetName==='gallery'&&dialog.open)gallery();else if(sheetName==='studio'&&dialog.open)studioPanel();
    }catch{
      if(stored&&!wall&&!busy){
        unreadable=true;
        galleryControls();
        notify('无法读取保存的壁纸，请在画廊重新导入或移除。');
      }
    }
  }
  document.addEventListener('visibilitychange',motionMode);
  window.addEventListener('blur',()=>{pausedByBlur=true;motionMode()});
  window.addEventListener('focus',()=>{pausedByBlur=false;motionMode()});
  reduce.addEventListener('change',motionMode);
  $('#local-wall').addEventListener('change',pickLocal);
  panels.studio=studioPanel;
  apply();motionMode();restore();
  return {sync,useBuiltIn,galleryControls,active:()=>inUse};
})();

// A session-scoped focus clock, driven by an absolute deadline. Hiding or
// throttling the page can't slow down the clock. Only its phase reaches the pet.
(()=>{
  const key='qunxing:focus',durations=[5,15,25,45],control=$('#focus-tool');
  let minutes=25,left=minutes*60,until=0,state='idle',handle;
  const format=n=>[Math.floor(n/60),n%60].map(d=>String(d).padStart(2,'0')).join(':');
  function render(){
    const active=state==='running',hold=state==='paused',done=state==='complete';
    const label=active||hold?format(left):done?'完成':'专注';
    control.querySelector('span').textContent=label;
    control.dataset.clock=state;
    control.title=active?'专注计时中':hold?'已暂停':done?'本轮已完成':'专注计时';
    control.setAttribute('aria-label',control.title+(active||hold?' '+label:''));
    if(!$('#timer-face'))return;
    $('#timer-face output').textContent=format(left);
    $('#timer-face').style.setProperty('--progress',1-left/(minutes*60));
    $('#timer-face small').textContent=active?'专注中':hold?'已暂停':done?'本轮已完成':'准备开始';
    const main=$('#timer-toggle');
    main.innerHTML=i(active?'Pause':'Play')+(active?'暂停':hold?'继续':done?'再来一轮':'开始专注');
    $('#timer-reset').disabled=state==='idle'&&left===minutes*60;
    $$('[data-minutes]').forEach(el=>{
      el.disabled=active||hold;
      el.setAttribute('aria-pressed',String(Number(el.dataset.minutes)===minutes));
    });
  }
  function persist(phase){
    try{sessionStorage.setItem(key,JSON.stringify({state,minutes,left,until}))}catch{}
    window.dispatchEvent(new CustomEvent(key,{detail:{phase,seconds:left}}));
  }
  function update(){
    clearTimeout(handle);
    if(state==='running'){
      const ms=until-Date.now();
      left=Math.max(0,Math.min(minutes*60,Math.ceil(ms/1000)));
      if(left>0){
        if(!document.hidden)handle=setTimeout(update,Math.min(1000,Math.max(60,ms-(left-1)*1000+12)));
      }else{
        state='complete';until=0;persist('complete');
        notify('已专注 '+minutes+' 分钟，起来活动一下吧。');
      }
    }
    render();
  }
  function reset(){
    state='idle';until=0;left=minutes*60;
    persist('reset');update();
  }
  function toggle(){
    const prev=state;
    if(prev==='running'){
      update();
      if(state==='complete')return;
      state='paused';until=0;persist('pause');
    }else{
      if(prev!=='paused')left=minutes*60;
      state='running';until=Date.now()+left*1000;
      persist(prev==='paused'?'resume':'start');
      dialog.close();
    }
    update();
  }
  function timer(){
    show('timer','专注计时','Timer',`
      <div id="timer-face" role="timer"><div>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="96" pathLength="1"/>
          <circle cx="100" cy="100" r="96" pathLength="1"/>
        </svg>
        <output aria-live="off"></output><small></small>
      </div></div>
      <div class="timer-options">${durations.map(n=>`<button data-minutes="${n}" class="sub-btn">${n} 分钟</button>`).join('')}</div>
      <div class="end">
        <button class="sub-btn" id="timer-reset">${i('TimerReset')}重置</button>
        <button class="primary" id="timer-toggle"></button>
      </div>
      <p class="small">计时保存在此标签页，切到后台后回来会自动校准。</p>`);
    $('#timer-reset').onclick=reset;
    $('#timer-toggle').onclick=toggle;
    $$('[data-minutes]').forEach(el=>el.onclick=()=>{minutes=Number(el.dataset.minutes);reset()});
    update();
  }
  panels.timer=timer;
  try{
    const saved=JSON.parse(sessionStorage.getItem(key));
    if(durations.includes(saved?.minutes)&&['idle','running','paused','complete'].includes(saved.state)
      &&Number.isInteger(saved.left)&&saved.left>=0&&saved.left<=saved.minutes*60
      &&Number.isSafeInteger(saved.until)&&saved.until<=Date.now()+saved.minutes*60000){
      ({state,minutes,left,until}=saved);
    }
  }catch{}
  document.addEventListener('visibilitychange',update);
  window.addEventListener('pageshow',()=>{
    update();
    if(state==='running')persist('resume');
  });
  update();
})();
