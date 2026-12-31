'use strict';
// The packaged Windows menu starts the sibling GUI on an explicit click.
// The GUI owns the Codex lifetime and has no pipe or IPC back to the pet.
const {spawn} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function createWallpaper({
  executable=process.execPath, directory=__dirname, platform=process.platform,
  start=spawn, onLaunch, onError
}) {
  if (platform!=='win32' || !path.isAbsolute(executable) ||
      path.basename(executable).toLowerCase()!=='qunxing.exe') return null;
  const root = path.dirname(executable);
  if (path.relative(path.join(root,'resources','app'),directory)!=='') return null;
  const file = path.join(root,'Qunxing-Codex.exe');
  const checksum = path.join(directory,'wallpaper.sha256');
  let active = null;
  function launch() {
    if (active) return;
    try {
      // A partial or mixed-version extraction must never run an unexpected file.
      const info = fs.lstatSync(file);
      if (!info.isFile() || info.size>64*1024*1024 ||
          createHash('sha256').update(fs.readFileSync(file)).digest('hex') !==
          fs.readFileSync(checksum,'utf8').trim()) {
        throw Error('Mismatched wallpaper launcher');
      }
      const child = start(file,[],{cwd:root,shell:false,detached:true,stdio:'ignore'});
      active = child;
      child.once('spawn',() => { if (active===child) onLaunch(); });
      child.once('error',() => {
        if (active!==child) return;
        active=null;
        onError();
      });
      child.once('exit',() => { if (active===child) active=null; });
      child.unref();
    } catch {
      active=null;
      onError();
    }
  }
  return {
    running:()=>Boolean(active),
    menu:()=>({
      label:active?'壁纸面板已启动 · 请查看系统托盘':'用龙娘壁纸打开 Codex',
      enabled:!active,click:launch
    })
  };
}
module.exports = {createWallpaper};
