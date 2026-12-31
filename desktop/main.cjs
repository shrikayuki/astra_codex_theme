'use strict';
const { app, BrowserWindow, Menu, Tray, ipcMain, protocol, screen, session, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { options, workArea, geometry, resize, snap, pointer, accept, scales } = require('./geometry.cjs');
const { watcher } = require('./relay.cjs');
const { createBackdrop } = require('./backdrop.cjs');
const { createWallpaper } = require('./wallpaper.cjs');

const scheme = 'qunxing';
const origin = scheme + '://local/companion.html';
const resource = name => path.join(__dirname, name);
const bundled = fs.existsSync(resource('companion.html'));
const page = bundled ? resource('companion.html') : resource('../dist/site/companion.html');
const {packs, paintings, themes} = bundled ? require('./menu.json') : require('./menu.cjs');
const actionCount = packs.flatMap(p => p.actions).length;
app.setName('群星');
app.enableSandbox();
for (const flag of ['disable-background-networking','disable-component-update','disable-sync','disable-domain-reliability']) {
  app.commandLine.appendSwitch(flag);
}
// The app only serves its private URL scheme. Disable name resolution for
// incidental Chromium services as well as rejecting network requests below.
app.commandLine.appendSwitch('host-resolver-rules','MAP * ~NOTFOUND');
if (process.platform === 'win32') app.setAppUserModelId('qunxing.codex.companion');
protocol.registerSchemesAsPrivileged([{scheme, privileges:{standard:true, secure:true}}]);

// Only the in-memory HTML document can be served. Pin its inline script(s)
// and deny all outbound requests, popups, permissions, downloads and frames.
function privateSession() {
  const document = fs.readFileSync(page, 'utf8').replace(/\r\n?/g, '\n');
  const scripts = [...document.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  const hashes = scripts.map(m => "'sha256-" + createHash('sha256').update(m[1]).digest('base64') + "'");
  const policy = [
    "default-src 'none'", "base-uri 'none'", "script-src " + hashes.join(' '),
    "style-src 'unsafe-inline'", "img-src data: blob:", "connect-src 'none'",
    "frame-ancestors 'none'", "form-action 'none'", "worker-src 'none'"
  ].join('; ');
  const ses = session.fromPartition('qunxing-private', {cache:false});
  ses.setPermissionRequestHandler((_contents, _permission, grant) => grant(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', e => e.preventDefault());
  ses.webRequest.onBeforeRequest(({url}, next) => {
    next({cancel:url !== origin && !url.startsWith('data:') && !url.startsWith('blob:')});
  });
  ses.protocol.handle(scheme, request => request.url === origin && request.method === 'GET'
    ? new Response(document,{headers:{
      'Content-Type':'text/html; charset=UTF-8', 'Content-Security-Policy':policy,
      'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer'
    }}) : new Response(null, {status:404}));
  return ses;
}

let win, tray;
const active = () => Boolean(win && !win.isDestroyed());
function start() {
  const prefFile = path.join(app.getPath('userData'), 'qunxing-window.json');
  let cfg;
  try { cfg = options(JSON.parse(fs.readFileSync(prefFile, 'utf8'))); }
  catch { cfg = options(); }
  const backdrop = createBackdrop({file:resource('Qunxing-Backdrop.exe')});
  const wallpaper = bundled && app.isPackaged ? createWallpaper({
    onLaunch:() => {
      backdrop?.set('off');
      cfg.backdrop='off';
      remember();
    },
    onError:() => require('electron').dialog.showErrorBox('群星 · Codex 壁纸',
      '无法打开 Qunxing-Codex.exe。请把同一个 Windows 便携包完整解压到新目录，再试一次。')
  }) : null;
  function remember() {
    if (!active()) return;
    const {x,y} = win.getBounds();
    Object.assign(cfg,{x,y});
    try { fs.writeFileSync(prefFile, JSON.stringify(cfg),{mode:0o600}); } catch {}
  }
  const startArea = workArea(cfg.x !== null && cfg.y !== null
    ? screen.getDisplayNearestPoint({x:cfg.x,y:cfg.y}) : screen.getPrimaryDisplay());
  const area = () => workArea(screen.getDisplayMatching(win.getBounds()));
  const initial = geometry(startArea, cfg.size, cfg, cfg.edge);
  const icon = fs.existsSync(resource('icon.png')) ? nativeImage.createFromPath(resource('icon.png')) : undefined;
  win = new BrowserWindow({
    ...initial, title:'群星', show:false, frame:false, transparent:true,
    backgroundColor:'#00000000', resizable:false, maximizable:false,
    fullscreenable:false, hasShadow:false, alwaysOnTop:cfg.top,
    autoHideMenuBar:true, skipTaskbar:false, icon,
    webPreferences:{
      session:privateSession(), preload:resource('preload.cjs'),
      additionalArguments:[
        cfg.painted?'--qunxing-art=1':'--qunxing-art=0',
        cfg.shuffle?'--qunxing-shuffle=1':'--qunxing-shuffle=0'
      ],
      sandbox:true, contextIsolation:true, nodeIntegration:false,
      nodeIntegrationInWorker:false, nodeIntegrationInSubFrames:false,
      webviewTag:false, navigateOnDragDrop:false, webSecurity:true,
      allowRunningInsecureContent:false, devTools:false, spellcheck:false
    }
  });
  const web = win.webContents;
  web.setWindowOpenHandler(() => ({action:'deny'}));
  web.on('will-navigate',e => e.preventDefault());
  web.on('will-attach-webview',e => e.preventDefault());
  web.on('will-frame-navigate',e => e.preventDefault());
  web.on('preload-error', () => console.error('未能启动桌宠交互。'));
  let ready = false, drag = null, draggingUntil = 0, through = false;
  let menuOpen = false, lastPointer = null;
  let walk = false, direction = 1, lastStep = 0;
  const send = (type, value) => {
    if (ready && active() && !web.isDestroyed()) web.send('qx:event',{type,value});
  };
  function ignore(on) {
    if (through === on || !active()) return;
    through = on;
    win.setIgnoreMouseEvents(on);
  }
  function stopWalking() {
    if (!walk) return;
    walk = false; send('walking',0);
  }
  function place(box, edge) {
    if (!active()) return;
    win.setBounds(box, false);
    cfg.edge = edge; send('edge',edge); remember();
  }
  function dock(edge) {
    stopWalking();
    place(geometry(area(),cfg.size,win.getBounds(),edge),edge);
  }
  function center() {
    stopWalking();
    const zone = workArea(screen.getPrimaryDisplay());
    const box = geometry(zone, cfg.size);
    box.x = Math.round(zone.x + (zone.width - box.width)/2);
    box.y = Math.round(zone.y + (zone.height - box.height)/2);
    place(box,'none'); show();
  }
  function moveDrag(last = false) {
    if (!drag || !active()) return;
    const at = screen.getCursorScreenPoint();
    const screenArea = workArea(screen.getDisplayNearestPoint(at));
    const bounds = geometry(screenArea,cfg.size,{x:at.x-drag.x,y:at.y-drag.y});
    win.setBounds(bounds,false);
    draggingUntil = Date.now() + 3200;
    if (!last) return;
    drag = null;
    const edge = cfg.snap ? snap(screenArea, bounds) : 'none';
    place(geometry(screenArea,cfg.size,bounds,edge),edge);
  }
  const listen = (channel,handler) => ipcMain.on('qx:' + channel,(event,arg) => {
    if (active() && accept(event,web,origin)) handler(arg);
  });
  listen('drag',stage => {
    if (stage === 'start') {
      stopWalking(); ignore(false);
      const cursor = screen.getCursorScreenPoint(), box = win.getBounds();
      drag = {x:cursor.x-box.x, y:cursor.y-box.y};
      draggingUntil = Date.now() + 3200;
      cfg.edge = 'none'; send('edge','none');
    } else if (stage === 'move' || stage === 'end') moveDrag(stage === 'end');
  });
  listen('hit',hit => {
    if (typeof hit === 'boolean' && !drag && !menuOpen && lastPointer) ignore(!hit);
  });
  listen('quit',() => app.quit());
  listen('menu',() => popup(false));

  function show() {
    if (!active()) return;
    if (win.isMinimized()) win.restore();
    win.showInactive();
  }
  function togglePause() {
    stopWalking();
    cfg.pause = !cfg.pause;
    send('pause',cfg.pause); remember();
  }
  function play(index) {
    const count = cfg.painted ? paintings.length : actionCount;
    if (!Number.isInteger(index) || index < 0 || index >= count) return;
    show(); stopWalking();
    send(cfg.painted ? 'painting' : 'action',index);
  }
  function chooseStyle(painted) {
    if (painted === cfg.painted) return;
    cfg.painted = painted;
    send('art',painted); remember(); show();
  }
  function toggleWalk() {
    if (walk) { stopWalking(); remember(); return; }
    if (cfg.pause) togglePause();
    dock('none'); show();
    walk = true; lastStep = Date.now(); direction = 1;
    send('walking',direction);
  }
  function template() {
    let cursor = 0;
    const actions = cfg.painted ? paintings.map((label,index)=>({label,click:()=>play(index)})) : packs.map(pack => ({
      label:pack.name, submenu:pack.actions.map(name => {
        const index = cursor++;
        return {label:name, click:() => play(index)};
      })
    }));
    const sep = {type:'separator'};
    return [
      {label:'群星 · GPT 龙娘',enabled:false},
      {label:'回到屏幕中央',click:center},
      {label:'桌宠画风',submenu:[
        {label:'精绘 '+actionCount,type:'radio',checked:!cfg.painted,click:()=>chooseStyle(false)},
        {label:'原画 '+paintings.length,type:'radio',checked:cfg.painted,click:()=>chooseStyle(true)}
      ]},
      {label:'随机动作',type:'checkbox',checked:cfg.shuffle,click:() => {
        cfg.shuffle=!cfg.shuffle;send('shuffle',cfg.shuffle);remember();
      }},
      {label:'播放动作',submenu:actions},
      ...(wallpaper ? [wallpaper.menu()] : []),
      ...(backdrop && !wallpaper?.running() ? [backdrop.menu(cfg.backdrop,level=>{
        cfg.backdrop=level;remember();
      })] : []),
      ...(process.platform==='win32' ? [
        {label:'复制 Codex 配色',submenu:themes.map(({name,variant,code})=>({
          label:name+' · '+(variant==='light'?'浅色':'深色'),
          click:()=>require('electron').clipboard.writeText(code)
        }))},
        {label:'打开 Codex 设置',click:()=>require('electron').shell.openExternal('codex://settings').catch(()=>{
          require('electron').dialog.showMessageBox({type:'info',title:'群星',message:'请在 Codex 桌面版中手动打开设置。'});
        })}
      ] : []),
      {label:'桌宠大小',submenu:scales.map(size => ({
        label:size+'%',type:'radio',checked:cfg.size===size,
        click:() => { cfg.size=size; place(resize(area(),win.getBounds(),size,cfg.edge),cfg.edge); }
      }))},
      sep,
      {label:'桌边散步',type:'checkbox',checked:walk,click:toggleWalk},
      {label:'靠左探头',click:() => dock('left')},
      {label:'靠右探头',click:() => dock('right')},
      {label:'拖到边缘自动吸附',type:'checkbox',checked:cfg.snap,click:() => {
        cfg.snap=!cfg.snap; if (!cfg.snap) dock('none'); remember();
      }},
      sep,
      {label:'保持置顶',type:'checkbox',checked:cfg.top,click:() => {
        cfg.top=!cfg.top;win.setAlwaysOnTop(cfg.top);remember();
      }},
      {label:'互动音效',type:'checkbox',checked:cfg.sound,click:() => {
        cfg.sound=!cfg.sound;send('sound',cfg.sound);remember();
      }},
      {label:'对话气泡',type:'checkbox',checked:cfg.bubbles,click:() => {
        cfg.bubbles=!cfg.bubbles;send('bubbles',cfg.bubbles);remember();
      }},
      {label:cfg.pause?'继续动作':'暂停动作',click:togglePause},
      sep,
      {label:'退出群星',click:() => app.quit()}
    ];
  }
  function popup(fromTray) {
    if (!active() || menuOpen) return;
    if (drag) moveDrag(true);
    const menu = Menu.buildFromTemplate(template());
    menuOpen = true;
    if (fromTray && tray) {
      menu.once('menu-will-close',() => { menuOpen=false; });
      tray.popUpContextMenu(menu);
    } else {
      menu.popup({window:win,callback:() => {menuOpen=false;}});
    }
  }
  if (icon && !icon.isEmpty()) {
    try {
      const small = icon.resize({width:24,height:24,quality:'best'});
      tray = new Tray(small);
      tray.setToolTip('群星 · 左键召回，右键设置');
      tray.on('click',center);
      tray.on('right-click',() => popup(true));
    } catch { /* The window menu also works without a system tray. */ }
  }
  Menu.setApplicationMenu(null);
  win.on('close',remember);
  win.on('closed',() => { ready = false; app.quit(); });
  const readPhase = watcher(phase => {
    if (phase !== 'idle') stopWalking();
    send('state',phase);
  });
  const ticks = [];
  web.once('did-finish-load',() => {
    ready = true;
    backdrop?.set(cfg.backdrop);
    send('art',cfg.painted);send('shuffle',cfg.shuffle);
    send('edge',cfg.edge);send('sound',cfg.sound);send('pause',cfg.pause);send('bubbles',cfg.bubbles);
    show();
    ticks.push(setInterval(() => {
      if (!active() || !win.isVisible() || win.isMinimized()) return;
      if (drag) { if (Date.now() > draggingUntil) moveDrag(true); return; }
      if (menuOpen) return;
      const box = win.getBounds();
      const p = pointer(box, screen.getCursorScreenPoint());
      if (p) {
        // Only normalized coordinates *inside* this window reach the page.
        lastPointer=p;
        send('pointer',p);
      } else if (lastPointer) lastPointer = null;
      if (walk && !cfg.pause) {
        const time = Date.now(), dt = Math.min(0.1,(time-lastStep)/1000);
        lastStep = time;
        if (p) return;
        const region = area();
        const left = region.x, right = left + region.width - box.width;
        const desired = box.x + direction * Math.max(1, Math.round(60*dt));
        if (desired >= right || desired <= left) {
          direction = desired >= right ? -1 : 1;
          send('walking',direction);
        }
        win.setPosition(Math.max(left,Math.min(right,desired)),box.y,false);
      }
    }, 33));
    ticks.push(setInterval(readPhase, 360));
    readPhase();
  });
  const adapt = () => {
    if (!active()) return;
    place(geometry(area(),cfg.size,win.getBounds(),cfg.edge),cfg.edge);
  };
  screen.on('display-removed',adapt);
  screen.on('display-metrics-changed',adapt);
  app.once('before-quit',() => {
    backdrop?.dispose();
    for (const timer of ticks) clearInterval(timer);
    if (tray && !tray.isDestroyed()) tray.destroy();
  });
  app.on('activate',center);
  app.on('second-instance',center);
  win.loadURL(origin).catch(() => {
    console.error('群星桌宠页面加载失败。请完整解压后重试。');
    app.exit(1);
  });
}
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start).catch(error => {console.error(error.message); app.exit(1);});
