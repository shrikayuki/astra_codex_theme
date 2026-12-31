// 群星 · One pose clock for the launcher, its settings preview and the desktop window.
;(()=>{
  'use strict';
  const doc=document,root=doc.documentElement,body=doc.body;
  const desktop=body.classList.contains('desktop-buddy');
  const native=desktop?window.qunxingDesktop:null;
  const $=sel=>doc.querySelector(sel);
  if(typeof window.createQunxing!=='function'||$('#qx-buddy'))return;
  const anchor=$('#perch'),composer=$('.composer'),input=$('#draft');
  const prefersStill=window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const icon=name=>window.qunxingIcons?.(name)||'';
  const defaults={mode:'perch',side:'right',x:.75,y:.62,size:100,bubbles:true,sound:false,hidden:false,paused:false,painted:false,shuffle:true};
  const config={...defaults};
  if(!desktop)try{
    const data=JSON.parse(localStorage.getItem('qunxing:buddy:v1'));
    if(['perch','free','edge'].includes(data?.mode))config.mode=data.mode;
    if(data?.side==='left')config.side=data.side;
    for(const key of ['x','y'])if(Number.isFinite(data?.[key]))config[key]=clamp(data[key],0,1);
    if(Number.isFinite(data?.size))config.size=clamp(Math.round(data.size),70,135);
    for(const key of ['bubbles','sound','hidden','paused','painted','shuffle'])if(typeof data?.[key]==='boolean')config[key]=data[key];
  }catch{/* Storage can be unavailable for a file opened from disk. */}
  function save(){
    if(!desktop)try{localStorage.setItem('qunxing:buddy:v1',JSON.stringify(config))}catch{}
  }
  const host=doc.createElement('div');
  host.id='qx-buddy';
  host.innerHTML=`<div class="qx-orbit" aria-hidden="true"></div>
    <canvas id="qx-canvas" width="288" height="312" aria-hidden="true"></canvas>
    <button type="button" id="qx-hit" aria-label="摸摸群星" aria-haspopup="dialog"></button>
    <div id="qx-bubble" role="status" hidden></div>
    <div class="qx-dust" aria-hidden="true"></div>`;
  body.append(host);
  const hit=$('#qx-hit'),canvas=$('#qx-canvas'),bubble=$('#qx-bubble'),dust=$('.qx-dust');
  const pet=window.createQunxing(canvas),actions=pet.actions;
  const valid=n=>Number.isInteger(n)&&n>=0&&n<actions.length;
  const interactive=n=>valid(n)?n:36;
  // Input and task events keep their action numbers. Each pack has its own
  // closest illustration for a tap, a gift, a task state or a walk.
  const rows=[
    0,2,2,3,4,5,0,7,8, // 摸摸
    1,1,1,4,1,5,1,1,1, // 甜点
    6,2,2,6,5,6,4,8,3, // 晚安
    0,2,3,3,4,5,0,7,8, // 巡航
    0,2,2,3,4,5,0,7,8, // 星航
    0,0,4,2,0,6,3,2,4  // 贴贴
  ];
  const representatives=[36,9,38,39,47,41,50,43,44];
  const hasArt=typeof pet.drawArt==='function'&&Array.isArray(pet.painted)&&pet.painted.length===9;
  config.painted=hasArt&&(typeof native?.config?.painted==='boolean'?native.config.painted:config.painted);
  if(typeof native?.config?.shuffle==='boolean')config.shuffle=native.config.shuffle;
  const choice=n=>config.painted?(rows[n]??0):n;
  const entry=n=>config.painted?pet.painted[choice(n)]:actions[n];
  const period=n=>Math.max(500,Number(entry(n)?.[1])||2400);
  const edge=()=>config.mode==='edge';
  const still=()=>prefersStill.matches||root.dataset.motion==='still'||(!desktop&&root.hasAttribute('data-paused'));
  const clock=()=>performance.now();
  let dialog=null,preview=null;
  let action=-1,elapsed=0,lastDraw=-1;
  let gesture=null,quietUntil=0;
  let base=36,focus=false;
  let idle=idleLoop();
  let lastTime=0,tickId=0,timeoutId=0;
  let bubbleTimer=0,bubbleUntil=0;
  let press=null,lastTap=0,tapTimer=0;
  let firstLayout=true,point={x:0,y:0},velocity={x:0,y:0},target={x:0,y:0};
  let width=160,height=173;
  let travelling=false;
  const trail={direction:1,changed:0,stop:0};
  let view={left:0,right:0,top:0,bottom:0};
  let keepClear=[];
  let blocked=false;
  hit.title=desktop?'轻点互动 · 拖动换位置 · 右键打开菜单':'轻点互动 · 拖动换位置 · 右键打开陪伴设置';
  if(!desktop)hit.setAttribute('aria-controls','buddy-dialog');

  // Only deliberate interactions call cue(). Decode the embedded WAVs on
  // first use so a muted desktop or launcher never creates an audio context.
  const decoded=new Map();
  const headSounds=['pat','bubble','purr'];
  const artSounds=['pat','bubble','flutter','welcome','stardust','land','purr','choose','choose'];
  const cooldowns={action:0,flutter:0,land:0};
  let audio,voice,request=0,lastSound='',lastHead='',lastAt=-Infinity;
  function actionSound(n){
    if(n===0||n===46)return 'head';
    if(config.painted)return artSounds[choice(n)];
    if([2,19,20,29,38,48].includes(n))return 'flutter';
    if([3,39].includes(n))return 'welcome';
    if([4,13,22,40].includes(n))return 'land';
    if([9,10,11,14,15,16,17,45,51].includes(n))return 'bubble';
    if(n===24)return 'pat';
    if([18,21,23,47,50].includes(n))return 'purr';
    if([12,25,26,31,35,52,53].includes(n))return 'stardust';
    return 'choose';
  }
  function audible(){
    return config.sound&&!config.paused&&!config.hidden&&!doc.hidden&&!blocked;
  }
  function stopSound(){
    ++request; // Invalidate a pending resume or decode as well.
    if(!voice)return;
    const {source,gain}=voice;
    voice=null;
    gain.gain.setTargetAtTime(0,audio.currentTime,.008);
    source.stop(audio.currentTime+.04);
  }
  async function cue(event){
    const now=clock();
    // A quick drop still has its own response after the wing beat.
    const slot=event==='flutter'||event==='land'?event:'action';
    if(!audible()||now<cooldowns[slot])return;
    let name=event;
    if(event==='head'){
      const pool=headSounds.filter(key=>key!==lastHead&&key!==lastSound);
      name=pool[Math.floor(Math.random()*pool.length)];
    }
    if(name===lastSound&&(voice||now-lastAt<800))return;
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx||!pet.sounds?.[name])return;
    cooldowns[slot]=now+200;
    const ticket=++request;
    try{
      if(!audio)audio=new Ctx();
      if(audio.state==='suspended')await audio.resume();
      if(ticket!==request||clock()-now>600)return;
      if(!decoded.has(name)){
        // Decode in memory. Both pages disallow network connections.
        const url=pet.sounds[name];
        const bytes=Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0));
        decoded.set(name,audio.decodeAudioData(bytes.buffer));
      }
      const buffer=await decoded.get(name);
      if(ticket!==request||!audible()||clock()-now>600||audio.state!=='running')return;
      stopSound();
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;
      gain.gain.value=.28;
      source.connect(gain).connect(audio.destination);
      source.onended=()=>{
        source.disconnect();gain.disconnect();
        if(voice?.source===source)voice=null;
      };
      source.start();
      voice={source,gain};
      lastSound=name;lastAt=clock();
      if(event==='head')lastHead=name;
    }catch{
      // Audio devices and autoplay permissions can change while the app runs.
      decoded.delete(name);
    }
  }
  function sparkle(){
    dust.replaceChildren();
    if(still()||config.paused||config.hidden||dialog?.open)return;
    for(let n=0;n<8;n++){
      const fleck=doc.createElement('i');
      const side=n%2===0?1:-1;
      fleck.textContent=n%3===0?'♥':'✦';
      fleck.style.setProperty('--qx-x',side*(.12+Math.random()*.31)*width+'px');
      fleck.style.setProperty('--qx-y',-(.15+Math.random()*.52)*height+'px');
      fleck.style.animationDelay=(n*.049)+'s';
      fleck.onanimationend=()=>fleck.remove();
      dust.append(fleck);
    }
  }
  function silence(){
    clearTimeout(bubbleTimer);bubble.hidden=true;bubbleUntil=0;
  }
  function speech(text,duration=2250){
    silence();
    if(!config.bubbles||!text||config.hidden||doc.hidden)return;
    bubble.textContent=text;
    bubble.hidden=false;
    bubbleUntil=clock()+duration;
    bubbleTimer=setTimeout(silence,duration);
    place();
  }

  // Coordinate space is the visible viewport. Coordinates denote the centre
  // of the drawing, not its bounding box, so a size change keeps the grip stable.
  function bounds(x,y){
    return {x:clamp(x,view.left,view.right),y:clamp(y,view.top,view.bottom)};
  }
  function perch(){
    const a=anchor?.getBoundingClientRect()||composer?.getBoundingClientRect();
    if(!a)return bounds(innerWidth*.64,innerHeight*.50);
    const left=anchor?a.left+a.width/2:a.left+a.width*.57;
    return {x:left,y:a.top-height*.431};
  }
  // Keep the pet's hit area clear of buttons even when a phone is rotated
  // or a previously saved position is restored on a smaller window.
  function readLayout(){
    const controls='aside button,#main button,.composer,.topbar,.saying';
    keepClear=Array.from(doc.querySelectorAll(controls),el=>el.getBoundingClientRect())
      .filter(r=>r.width&&r.height&&r.right>0&&r.left<innerWidth);
    const hero=$('.hero')?.getBoundingClientRect();
    const title=$('.welcome')?.getBoundingClientRect();
    if(hero&&title)keepClear.push(
      {left:title.left,right:title.right,top:title.top,bottom:title.bottom,soft:true},
      {left:hero.left+hero.width*.72,right:innerWidth,top:hero.top+hero.height*.2,
        bottom:hero.bottom-hero.height*.32,soft:true}
    );
  }
  function inColumn(x,r){return x+width*.35>r.left&&x-width*.35<r.right}
  function wouldBlock({x,y},list=keepClear){
    return list.some(r=>inColumn(x,r)&&y+height*.44>r.top&&y-height*.44<r.bottom);
  }
  function safeRest(x,y){
    const column=keepClear.filter(r=>inColumn(x,r));
    const offsets=[y,...column.flatMap(r=>[r.top-height*.44-2,r.bottom+height*.44+2])]
      .filter(v=>v>=view.top&&v<=view.bottom).sort((a,b)=>Math.abs(a-y)-Math.abs(b-y));
    for(const list of [column,column.filter(r=>!r.soft)]){
      const available=offsets.find(v=>!wouldBlock({x,y:v},list));
      if(available!==undefined)return {x,y:available};
    }
    // Very short landscape viewports can have no unused space at one side.
    return perch();
  }
  function restingPoint(){
    if(desktop){
      const shift=edge()?(config.side==='left'?-1:1)*width*.23:0;
      return {x:innerWidth*.5+shift,y:innerHeight-height*.50};
    }
    if(config.mode==='perch')return perch();
    if(edge()){
      const margin=innerWidth-(composer?.getBoundingClientRect().right||innerWidth);
      const offset=margin<width*.47?width*.22:clamp(margin-width*.35-2,width*.12,width*.22);
      const x=config.side==='left'?width*.22:innerWidth-offset;
      const y=bounds(0,innerHeight*config.y).y;
      return safeRest(x,y);
    }
    const p=bounds(config.x*innerWidth,config.y*innerHeight);
    return safeRest(p.x,p.y);
  }
  function place(){
    host.style.transform='translate3d('+Math.round(point.x-width/2)+'px,'+Math.round(point.y-height/2)+'px,0)';
    if(!bubble.hidden){
      const max=innerWidth/2-3;
      const half=Math.min(max,bubble.offsetWidth/2+5);
      const drift=clamp(point.x,half,innerWidth-half)-point.x;
      bubble.style.setProperty('--qx-drift',drift+'px');
      bubble.style.setProperty('--qx-tail',clamp(-drift,18-half,half-18)+'px');
      bubble.classList.toggle('qx-below',!desktop&&point.y-height*.5-bubble.offsetHeight<4);
    }
  }
  function measure(immediate=false){
    if(desktop){
      width=Math.floor(Math.min(innerWidth*.97,innerHeight*.78));
    }else{
      const wide=innerWidth>680;
      const area=$('#main')?.clientWidth||innerWidth;
      const natural=wide?clamp(area*.156,116,191):clamp(area*.25,82,108);
      width=Math.round(natural*config.size/100);
      if(config.mode==='perch'){
        const a=perch(),line=$('.saying')?.getBoundingClientRect();
        if(line&&a.x>line.right)width=Math.min(width,Math.max(wide?102:71,(a.x-line.right-5)*2.64));
        if(!wide)width=Math.min(width,Math.max(72,area*.30));
      }
      width=clamp(width,60,Math.min(innerWidth*.65,innerHeight*.46));
    }
    height=width*13/12;
    host.style.width=width+'px';
    host.style.height=height+'px';
    host.dataset.mode=desktop&&!edge()?'desktop':config.mode;
    host.dataset.side=config.side;
    view={left:width*.41,right:innerWidth-width*.41,
      top:height*.48+(desktop?0:Math.min(65,innerHeight*.125)),bottom:innerHeight-height*.49};
    if(!desktop)readLayout();
    if(!press?.moving)target=restingPoint();
    if(firstLayout||immediate||still()||config.paused||desktop){
      velocity={x:0,y:0};point={...target};firstLayout=false;place();
    }
    refresh();
  }
  function moving(){
    return Math.abs(point.x-target.x)+Math.abs(point.y-target.y)>.25||
      Math.abs(velocity.x)+Math.abs(velocity.y)>1;
  }
  function advance(dt){
    if(!moving())return;
    if(still()||config.paused){
      point={...target};velocity={x:0,y:0};
    }else{
      // Analytic, critically damped spring. A large frame interval cannot
      // launch the character off-screen when the device wakes from sleep.
      const rate=press?.moving?44:20;
      const d=dt/1000,decay=Math.exp(-rate*d);
      for(const key of ['x','y']){
        const v=velocity[key],delta=point[key]-target[key],s=v+rate*delta;
        point[key]=target[key]+(delta+d*s)*decay;
        velocity[key]=(v-rate*d*s)*decay;
      }
      if(!moving()){point={...target};velocity={x:0,y:0}}
    }
    place();
  }
  function roam(now,dt){
    travelling=false;
    if(desktop||config.mode!=='free'||press||gesture||focus||still()||config.paused||
       base!==36||dialog?.open||now<trail.changed||now<quietUntil)return;
    if(!trail.stop){
      trail.stop=now+2350+Math.random()*1440;
      trail.direction=target.x>innerWidth*.66?-1:target.x<innerWidth*.34?1:-trail.direction;
    }
    const dx=trail.direction*dt*.058;
    const next=bounds(target.x+dx,target.y);
    if(now>=trail.stop||next.x===target.x||wouldBlock(next)){
      trail.stop=0;trail.changed=now+4700+Math.random()*6000;return;
    }
    travelling=true;target=next;
  }
  function mode(value,side=config.side){
    if(desktop||!['perch','edge','free'].includes(value))return;
    config.mode=value;
    config.side=side;
    trail.stop=0;trail.changed=clock()+2700;
    gesture=null;save();measure();sync();
  }
  function setArt(value){
    if(!hasArt||value===config.painted)return;
    config.painted=value;
    idle=idleLoop();elapsed=0;lastDraw=-1;
    silence();
    if(gesture){
      gesture.line=entry(gesture.id)[2];
      if(Number.isFinite(gesture.until))gesture.until=clock()+period(gesture.id);
    }
    save();refresh();sync();cue('choose');
  }

  function toPose(n,delta,force=false,position){
    if(action!==n||force){
      host.classList.toggle('qx-flipped',n===49&&config.side==='right'&&edge());
      host.dataset.art=String(config.painted);
      if(config.painted)host.dataset.row=String(choice(n));
      else delete host.dataset.row;
    }
    if(action!==n){
      action=n;elapsed=0;lastDraw=-1;host.dataset.action=String(n);
      if(dialog?.open)sync();
    }
    const staticPose=still()||config.paused;
    if(!staticPose)elapsed=position??(elapsed+delta);
    const fps=root.dataset.motion==='balanced'?12:24;
    const frame=staticPose?-2:Math.floor(elapsed*fps/1000);
    if(!force&&frame===lastDraw)return;
    lastDraw=frame;
    const phase=staticPose?(n===36?.03:.35):(elapsed%period(n))/period(n);
    if(config.painted)pet.drawArt(choice(n),phase);
    else pet.draw(n,phase);
    mirrorPreview();
  }
  function mirrorPreview(){
    if(dialog?.open&&preview){
      const ctx=preview.getContext('2d');
      ctx.clearRect(0,0,preview.width,preview.height);ctx.drawImage(canvas,0,0);
    }
  }
  // The first illustration can finish loading after a pause or a style
  // switch. There might be no subsequent animation frame to refresh the UI.
  canvas.addEventListener('qunxing:art-ready',()=>{
    if(config.painted)mirrorPreview();
    else if(action>=0&&!blocked)toPose(action,0,true);
  });
  function idleLoop(){
    const count=config.painted?pet.painted.length:actions.length;
    return {id:36,time:0,draw:pet.createShuffle(count)};
  }
  function override(now){
    if(press?.moving)return 48;
    if(gesture&&gesture.until<=now)gesture=null;
    if(gesture)return gesture.id;
    if(edge())return 49;
    if(travelling)return trail.direction===1?37:38;
    if(base!==36)return base;
    return focus?43:null;
  }
  function paint(now,dt,force=false){
    const active=override(now);
    if(active!==null||!config.shuffle)return toPose(active??36,dt,force);
    if(press||dialog?.open||config.paused||still())return toPose(idle.id,dt,force);
    // Advance only while the idle pet is visible. A task, touch or walk
    // borrows the stage without consuming time or drawing from the bag.
    idle.time+=dt;
    const cycle=period(idle.id);
    if(idle.time>=cycle*Math.ceil(6000/cycle)){
      const next=idle.draw(choice(idle.id));
      idle.id=config.painted?representatives[next]:next;
      idle.time=0;
    }
    toPose(idle.id,dt,force,idle.time);
  }
  function run(now){
    tickId=0;
    if(blocked)return;
    const dt=lastTime?clamp(now-lastTime,0,90):0;
    lastTime=now;
    if(!desktop)roam(now,dt);
    if(!desktop&&moving())advance(dt);
    paint(now,dt);
    schedule();
  }
  function schedule(){
    if(blocked||tickId)return;
    if(!still()&&!config.paused){
      tickId=requestAnimationFrame(run);
    }else if(gesture&&Number.isFinite(gesture.until)){
      clearTimeout(timeoutId);
      timeoutId=setTimeout(refresh,Math.max(10,gesture.until-clock()+5));
    }
  }
  function refresh(){
    clearTimeout(timeoutId);
    host.dataset.shuffle=String(config.shuffle);
    const obscured=!desktop&&(
      doc.body.classList.contains('menu-open')||
      !!$('#sheet[open]')||!!$('#tones:not([hidden])'));
    const offscreen=!desktop&&!press&&config.mode==='perch'&&
      (target.y+height/2<0||target.y-height/2>innerHeight);
    blocked=doc.hidden||(!dialog?.open&&(config.hidden||obscured||offscreen));
    if(!audible())stopSound();
    host.hidden=blocked||config.hidden||Boolean(dialog?.open);
    if(tickId){cancelAnimationFrame(tickId);tickId=0}
    lastTime=0;
    if(blocked)return;
    if(bubbleUntil<clock())silence();
    paint(clock(),0,true);place();schedule();
  }
  function animate(n,opts={}){
    if(!valid(n))return;
    const now=clock();
    quietUntil=now+2700;
    if(gesture?.id===n&&opts.extend){
      gesture.until=now+(opts.duration??period(n));schedule();return;
    }
    elapsed=0;
    gesture={id:n,until:now+(opts.duration??period(n)),line:opts.line??entry(n)[2]};
    if(opts.speak!==false)speech(gesture.line,opts.bubbleTime);
    if(opts.spark)sparkle();
    if(opts.audio)cue(actionSound(n));
    refresh();sync();
  }
  function interact(id){
    animate(id,{spark:true,audio:true,duration:Math.max(2100,period(id))});
  }

  // Only the hand-off, not the page under it, receives a pointer gesture.
  function region(event){
    const rect=canvas.getBoundingClientRect();
    const x=(event.clientX-rect.left)/rect.width,y=(event.clientY-rect.top)/rect.height;
    if(y<.33)return 46;
    if(y<.53)return config.painted?47:45;
    if(y>.79)return 40;
    if(x<.36||x>.64)return 52;
    return 47;
  }
  function begin(event){
    if(press||event.button!==0||event.isPrimary===false)return;
    const x=event.clientX,y=event.clientY;
    press={pointer:event.pointerId,x,y,sx:event.screenX,sy:event.screenY,
      dx:x-point.x,dy:y-point.y,zone:region(event),moving:false,held:false};
    hit.setPointerCapture?.(event.pointerId);
    clearTimeout(tapTimer);
    tapTimer=setTimeout(()=>{
      if(!press||press.moving)return;
      press.held=true;
      animate(46,{duration:Infinity,spark:true,audio:true,line:'再摸一会儿嘛～'});
    },475);
  }
  function drag(event){
    if(!press||press.pointer!==event.pointerId)return;
    const distance=desktop?Math.hypot(event.screenX-press.sx,event.screenY-press.sy):
      Math.hypot(event.clientX-press.x,event.clientY-press.y);
    if(!press.moving){
      if(distance<5)return;
      clearTimeout(tapTimer);silence();gesture=null;
      press.moving=true;lastTap=0;
      host.classList.add('qx-dragging');
      cue('flutter');
      native?.drag('start');
      toPose(48,0);
    }
    if(desktop)native?.drag('move');
    else target=bounds(event.clientX-press.dx,event.clientY-press.dy);
    if(still()||config.paused){advance(16);toPose(48,0)}
    else schedule();
  }
  function finish(event,cancelled){
    if(!press||press.pointer!==event.pointerId)return;
    const touch=press;press=null;clearTimeout(tapTimer);
    if(hit.hasPointerCapture?.(touch.pointer))hit.releasePointerCapture(touch.pointer);
    host.classList.remove('qx-dragging');
    if(touch.moving){
      if(desktop)native?.drag('end');
      else if(!cancelled){
        const box=composer?.getBoundingClientRect();
        const near=event.clientX<Math.max(34,width*.35)||event.clientX>innerWidth-Math.max(34,width*.35);
        config.x=target.x/innerWidth;config.y=target.y/innerHeight;
        if(near)mode('edge',event.clientX<innerWidth/2?'left':'right');
        else if((box&&event.clientX>=box.left&&event.clientX<=box.right&&
          Math.abs(target.y+height*.43-box.top)<height*.52)||wouldBlock(target))mode('perch');
        else mode('free');
      }else measure();
      if(!cancelled)cue('land');
      if(!cancelled&&!edge())animate(39,{line:'在这里陪你！',duration:1450});
      else refresh();
      return;
    }
    if(touch.held){lastTap=0;gesture=null;refresh();return}
    if(cancelled){lastTap=0;return}
    const now=event.timeStamp||clock();
    if(lastTap&&now-lastTap<330)doubleTap();
    else{lastTap=now;interact(touch.zone)}
  }
  function doubleTap(){
    lastTap=0;
    if(!desktop&&config.mode!=='perch'){mode('perch');cue('welcome');animate(39,{line:'回来啦！'})}
    else interact(valid(53)?53:52);
  }
  hit.addEventListener('pointerdown',begin);
  hit.addEventListener('pointermove',drag);
  hit.addEventListener('pointerup',e=>finish(e,false));
  for(const event of ['pointercancel','lostpointercapture'])hit.addEventListener(event,e=>finish(e,true));
  hit.addEventListener('click',e=>{if(e.detail===0&&!press)interact(46)});
  // Honour the system double-click interval too. The pointer path clears
  // lastTap after a double tap so touch and mouse cannot fire twice.
  hit.addEventListener('dblclick',()=>{if(lastTap&&!press)doubleTap()});
  hit.addEventListener('contextmenu',e=>{
    e.preventDefault();
    if(press)finish({pointerId:press.pointer},true);
    if(desktop)native?.menu();else openSettings();
  });
  hit.addEventListener('keydown',e=>{
    if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){
      e.preventDefault();if(desktop)native?.menu();else openSettings();
    }
  });

  function populateMenu(){
    const select=$('#qx-action');
    if(select.dataset.art===String(config.painted))return;
    select.dataset.art=String(config.painted);
    select.replaceChildren();
    const treats=$('#buddy-dialog .qx-treats');
    if(config.painted){
      pet.painted.forEach(([title],row)=>select.append(new Option(title,row)));
      treats.innerHTML=`<button type="button" data-qx-play="47">${icon('Heart')}抱爱心</button>
        <button type="button" data-qx-play="9">${icon('Sparkles')}端蛋糕</button>`;
    }else{
      for(const [first,last,title] of [[36,45,'星航'],[45,actions.length,'贴贴'],[0,9,'摸摸'],[9,18,'甜点'],[18,27,'晚安'],[27,36,'巡航']]){
        const group=doc.createElement('optgroup');group.label=title;
        for(let n=first;n<last;n++)if(valid(n))group.append(new Option(actions[n][0],n));
        if(group.childElementCount)select.append(group);
      }
      treats.innerHTML=`<button type="button" data-qx-play="46">${icon('HandHeart')}摸摸头</button>
        <button type="button" data-qx-play="51"><i class="qx-ticket" aria-hidden="true">✦</i>喂额度卡</button>`;
    }
  }
  function sync(){
    if(!dialog)return;
    populateMenu();
    const find=sel=>dialog.querySelector(sel);
    const n=interactive(action);
    for(const button of dialog.querySelectorAll('[data-qx-art]')){
      button.setAttribute('aria-pressed',String(button.dataset.qxArt===String(config.painted)));
    }
    for(const button of dialog.querySelectorAll('[data-qx-mode]')){
      button.setAttribute('aria-pressed',String(config.mode===button.dataset.qxMode));
    }
    for(const button of dialog.querySelectorAll('[data-qx-toggle]')){
      const key=button.dataset.qxToggle;
      const value=config[key];
      button.setAttribute('aria-pressed',String(key==='hidden'?!value:value));
      const caption=button.querySelector('span');
      caption.textContent={
        shuffle:'随机动作',paused:value?'继续动画':'暂停动画',hidden:value?'显示群星':'隐藏群星',
        sound:value?'音效开':'音效关',bubbles:value?'气泡开':'气泡关'
      }[key];
    }
    find('#qx-shuffle-hint').textContent=!config.shuffle?'仅在互动或点播时换动作':
      edge()?'贴边时暂停，离开后继续':config.painted?'每轮 9 幅原画，不重复':'每轮 '+actions.length+' 个动作，不重复';
    const range=find('#qx-size');
    range.value=config.size;
    find('output').textContent=config.size+'%';
    find('#qx-action').value=String(choice(n));
    find('.qx-bottom a').href='qunxing.html#'+(config.painted?'art-':'action-')+choice(n);
    find('#qx-name').textContent=entry(n)[0];
    find('#qx-line').textContent=gesture?.line??entry(n)[2];
    find('#qx-message').textContent=config.hidden?'已在启动台隐藏。点「显示群星」即可恢复。':
      config.paused?'动画已暂停。选动作仍可看静态姿势。':
      still()?'已启用减少动态效果，当前展示静态姿势。':
      config.mode==='perch'&&config.painted?'轻点脸颊送颗爱心，点翅膀看她飞起来。':
      config.mode==='perch'?'轻点脸颊、翅膀或小靴子，长按可以摸头。':
      config.mode==='free'?'松手后她会四处散步。拖到边缘会探头，双击回到输入框。':
      '拖到屏幕另一侧可以换边，双击回到输入框。';
  }
  function settings(){
    dialog=doc.createElement('dialog');
    dialog.id='buddy-dialog';dialog.setAttribute('aria-labelledby','qx-title');
    const modeButton=(name,glyph,title)=>`<button type="button" data-qx-mode="${name}">${icon(glyph)}${title}</button>`;
    const toggle=(key,glyph)=>`<button type="button" data-qx-toggle="${key}">${icon(glyph)}<span></span></button>`;
    const styles=hasArt?`<div class="qx-looks" role="group" aria-label="桌宠画风">
      <button type="button" data-qx-art="false" title="精绘 · ${actions.length} 个动作">精绘<small>${actions.length}</small></button>
      <button type="button" data-qx-art="true" title="原画 · ${pet.painted.length} 幅插画">原画<small>${pet.painted.length}</small></button>
    </div>`:'';
    dialog.innerHTML=`
      <header class="qx-title"><h2 id="qx-title">${icon('PawPrint')}陪伴设置</h2>${styles}
        <button type="button" id="qx-close" aria-label="关闭陪伴设置" autofocus>${icon('X')}</button>
      </header>
      <div class="qx-scroller">
        <div class="qx-portrait">
          <div class="qx-stars" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
          <canvas width="288" height="312" id="qx-thumb" aria-hidden="true"></canvas>
          <div class="qx-intro">
            <div><h3>群星</h3><span id="qx-name"></span></div>
            <p id="qx-line" aria-live="polite"></p>
            <div class="qx-treats"></div>
          </div>
        </div>
        <div class="qx-choices" role="group" aria-label="陪伴位置">
          ${modeButton('perch','MessageCircle','守在输入框')}${modeButton('free','Orbit','自由散步')}${modeButton('edge','PanelLeft','贴边探头')}
        </div>
        <div class="qx-adjust">
          <label for="qx-size">大小</label><input type="range" id="qx-size" min="70" max="135" step="5" value="100">
          <output for="qx-size">100%</output>
        </div>
        <div class="qx-adjust">
          <label for="qx-action">动作</label>
          <select id="qx-action"></select>
          <button type="button" id="qx-random" title="随机点播一次" aria-label="随机点播一次">${icon('Dices')}</button>
        </div>
        <button type="button" class="qx-shuffle" data-qx-toggle="shuffle" aria-label="随机动作" aria-describedby="qx-shuffle-hint">
          <span></span><small id="qx-shuffle-hint"></small><i aria-hidden="true"></i>
        </button>
        <div class="qx-options">
          ${toggle('sound','Sparkles')}${toggle('bubbles','MessageCircle')}${toggle('paused','Pause')}${toggle('hidden','Eye')}
        </div>
        <p id="qx-message"></p>
        <div class="qx-bottom">
          <a href="qunxing.html" target="_blank" rel="noopener">动作图鉴与混搭${icon('ArrowUpRight')}</a>
          <button type="button" id="qx-reset">${icon('RotateCw')}恢复默认</button>
        </div>
      </div>`;
    body.append(dialog);preview=$('#qx-thumb');
    const select=$('#qx-action');
    const playChoice=index=>showAction(config.painted?representatives[index]:index);
    select.addEventListener('change',()=>playChoice(Number(select.value)));
    $('#qx-size').addEventListener('input',e=>{
      config.size=Number(e.target.value);save();measure(true);sync();
    });
    dialog.addEventListener('click',e=>{
      if(e.target===dialog){
        const r=dialog.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
      }
      const b=e.target.closest('button');
      if(!b)return;
      if(b.id==='qx-close'){dialog.close();return}
      if(b.id==='qx-reset'){
        Object.assign(config,defaults);idle=idleLoop();gesture=null;silence();save();measure(true);sync();return;
      }
      if(b.hasAttribute('data-qx-art')){setArt(b.dataset.qxArt==='true');return}
      if(b.id==='qx-random'){
        const count=select.options.length;
        playChoice((choice(action)+1+Math.floor(Math.random()*(count-1)))%count);return;
      }
      if(b.dataset.qxMode){
        if(b.dataset.qxMode==='free'&&config.mode==='perch'){
          config.x=point.x/innerWidth;config.y=(point.y-5)/innerHeight;
        }
        if(config.mode!==b.dataset.qxMode)cue(b.dataset.qxMode==='perch'?'welcome':'choose');
        mode(b.dataset.qxMode);
        if(config.mode==='edge')animate(49,{duration:1600,speak:false});
        return;
      }
      if(b.hasAttribute('data-qx-play')){showAction(Number(b.dataset.qxPlay));return}
      const key=b.dataset.qxToggle;
      if(!['paused','sound','hidden','bubbles','shuffle'].includes(key))return;
      config[key]=!config[key];
      if(key==='bubbles'||key==='hidden')silence();
      save();refresh();sync();
    });
    dialog.addEventListener('close',()=>{
      if(gesture?.until===Infinity){gesture.until=clock()+period(gesture.id);elapsed=0}
      if(gesture&&gesture.until>clock()&&gesture.line)speech(gesture.line);
      measure(true);
    });
  }
  function showAction(n){
    if(valid(n))animate(n,{audio:true,duration:Infinity,speak:false});
  }
  function openSettings(){
    if(desktop)return;
    if(!dialog)settings();
    if(!dialog.open)dialog.showModal();
    sync();refresh();
  }
  function launchEvent(e){
    // The save handler can replace the icon that originally received the click.
    const b=e.composedPath().find(node=>node?.tagName==='BUTTON');
    if(!b)return;
    if(b.matches('[data-open="buddy"]')){
      e.stopPropagation();openSettings();return;
    }
    // Trigger only on actual UI changes. No prompt or project contents are read.
    if(b.matches('[data-action="save"]'))saved();
    if(b.matches('[data-prompt]'))animate(42,{line:'让我想一想…'});
  }
  function saved(){
    if($('.save.marked'))animate(40,{line:'草稿收好啦。',spark:true});
  }
  function localEvents(){
    doc.addEventListener('click',launchEvent);
    doc.addEventListener('keydown',e=>{
      if(e.target===input&&e.defaultPrevented&&!e.repeat&&!e.isComposing&&
         (e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')saved();
    });
    input?.addEventListener('input',()=>{
      if(config.hidden||press||config.paused)return;
      animate(43,{duration:1350,speak:false,extend:true});
    });
    input?.addEventListener('focus',()=>{
      if(config.mode==='free'&&wouldBlock(point))mode('perch');
    });
    window.addEventListener('qunxing:focus',e=>{
      const phase=e.detail?.phase;
      if(phase==='start'||phase==='resume'){focus=true;animate(43,{line:'我陪你一起专注。'})}
      if(phase==='pause'){focus=false;animate(42,{line:'慢慢来，不着急。'})}
      if(phase==='reset'){focus=false;gesture=null;refresh()}
      if(phase==='complete'){focus=false;animate(40,{line:'做得好，起来走走吧！',spark:true})}
    });
    const observer=new MutationObserver(refresh);
    observer.observe(body,{attributes:true,attributeFilter:['class']});
    const sheet=$('#sheet'),tones=$('#tones');
    if(sheet){
      observer.observe(sheet,{attributes:true,attributeFilter:['open']});
      sheet.addEventListener('close',()=>{
        if(!sheet.open&&sheet.dataset.sheet==='launch')animate(39,{line:'出发，去 Codex 见！'});
      });
    }
    if(tones)observer.observe(tones,{attributes:true,attributeFilter:['hidden']});
    new MutationObserver(()=>measure(true)).observe(root,{attributes:true,attributeFilter:['class','data-motion','data-paused']});
    if(composer&&window.ResizeObserver){
      const resizer=new ResizeObserver(()=>measure(true));
      for(const el of [composer,$('.hero'),$('.saying'),$('#main')])if(el)resizer.observe(el);
    }
    window.addEventListener('scroll',()=>{
      if(!press)measure(true);
    },{passive:true});
    doc.fonts?.ready.then(()=>measure(true));
  }

  // Native messages contain only short, enumerated status tags. Neither the
  // renderer nor the companion stores prompts, command output or path names.
  function desktopEvents(){
    if(!native)return;
    let lastPixel=null,stateTimer=0;
    const states={
      idle:[36,''],thinking:[42,'我在想办法。'],tool:[43,'工具开动啦！'],
      waiting:[42,'等你确认一下。'],done:[40,'本轮结束啦！'],
      interrupt:[41,'先停一下。'],rest:[50,'休息一会儿…']
    };
    function hitTest(pos){
      if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.y)||press?.moving)return;
      const x=pos.x*innerWidth,y=pos.y*innerHeight;
      const rect=canvas.getBoundingClientRect();
      let px=Math.floor((x-rect.left)/rect.width*canvas.width);
      const py=Math.floor((y-rect.top)/rect.height*canvas.height);
      if(host.classList.contains('qx-flipped'))px=canvas.width-1-px;
      let opaque=false;
      if(px>=0&&px<canvas.width&&py>=0&&py<canvas.height){
        try{opaque=canvas.getContext('2d').getImageData(px,py,1,1).data[3]>14}
        catch{opaque=Math.abs(px-canvas.width/2)<canvas.width*.37}
      }
      if(opaque!==lastPixel){native.hit?.(opaque);lastPixel=opaque}
    }
    native.onEvent(event=>{
      if(!event||typeof event!=='object')return;
      const {type,value}=event;
      if(type==='pointer'){hitTest(value);return}
      if(type==='walking'&&[-1,0,1].includes(value)){
        travelling=value!==0;trail.direction=value||1;
        refresh();return;
      }
      if(type==='state'&&Object.hasOwn(states,value)){
        clearTimeout(stateTimer);
        const [next,line]=states[value];
        base=next;gesture=null;
        if(line)speech(line,value==='waiting'?5600:2200);else silence();
        if(value==='done')sparkle();
        if(value==='interrupt'||value==='done')stateTimer=setTimeout(()=>{base=36;refresh()},Math.max(2200,period(base)));
        if(!['idle','rest'].includes(value))animate(next,{duration:Math.max(2300,period(next)),speak:false});
        else refresh();
      }else if(type==='edge'&&['left','right','none'].includes(value)){
        config.mode=value==='none'?'free':'edge';
        if(value!=='none')config.side=value;
        gesture=null;lastPixel=null;measure(true);
      }else if(type==='art'&&typeof value==='boolean'){
        setArt(value);lastPixel=null;
      }else if(type==='shuffle'&&typeof value==='boolean'){
        config.shuffle=value;refresh();
      }else if(type==='painting'&&config.painted&&Number.isInteger(value)&&value>=0&&value<representatives.length){
        interact(representatives[value]);
      }else if(type==='action'&&valid(value)){
        interact(value);
      }else if(type==='sound'&&typeof value==='boolean'){
        config.sound=value;if(!value)stopSound();
      }else if(type==='recall'&&value===true){
        cue('welcome');
      }else if(type==='bubbles'&&typeof value==='boolean'){
        config.bubbles=value;if(!value)silence();
      }else if(type==='pause'&&typeof value==='boolean'){
        config.paused=value;refresh();
      }
    });
    doc.addEventListener('keydown',e=>{if(e.key==='Escape')native.quit?.()});
  }

  if(desktop)desktopEvents();else localEvents();
  doc.addEventListener('visibilitychange',refresh);
  window.addEventListener('resize',()=>measure(true));
  window.addEventListener('pageshow',()=>measure(true));
  window.addEventListener('pagehide',()=>{
    cancelAnimationFrame(tickId);tickId=0;
    clearTimeout(timeoutId);clearTimeout(tapTimer);silence();stopSound();
  });
  prefersStill.addEventListener('change',()=>measure(true));
  measure(true);
})();
