'use strict';
// Only the trusted main process starts this optional, packaged Windows helper.
// No IPC command or document-supplied path is ever executed here.
const {spawn} = require('node:child_process');
const {existsSync} = require('node:fs');
const path = require('node:path');

const levels = [
  ['light','淡雅'], ['dark','标准'], ['bright','鲜明'], ['off','关闭']
];

function createBackdrop({file,platform=process.platform,start=spawn,exists=existsSync}) {
  if (platform !== 'win32' || !path.isAbsolute(file) || !exists(file)) return null;
  let active = null, failed = false, closed = false;
  function stop() {
    const child = active;
    active = null;
    if (child) child.stdin.end(); // EOF also works when the desktop process is closed abruptly.
  }
  function set(value) {
    if (closed || !levels.some(([id]) => id === value)) return;
    failed = false;
    if (value === 'off') { stop(); return; }
    if (!active) {
      try {
        const child = start(file, [], {
          stdio:['pipe','ignore','ignore'], windowsHide:true, shell:false, cwd:path.dirname(file),
          env:Object.fromEntries(Object.entries(process.env).filter(([k]) =>
            /^(systemroot|windir|temp|tmp)$/i.test(k)))
        });
        active = child;
        const disconnect = () => {
          if (active !== child) return;
          failed = true;
          stop();
        };
        child.once('error',disconnect);
        child.once('exit',disconnect);
        child.stdin.on('error',disconnect);
      } catch { failed = true; active = null; return; }
    }
    active.stdin.write(value+'\n');
  }
  function menu(value,onChoice) {
    const items = levels.map(([id,label]) => ({
      label,type:'radio',checked:value===id,click:() => {set(id);onChoice(id);}
    }));
    if (failed && value!=='off') items.push({type:'separator'},{label:'重新加载立绘',click:()=>set(value)});
    return {label:'Codex 龙娘背景',submenu:items};
  }
  return {set,menu,dispose(){closed=true;stop();}};
}

module.exports = {createBackdrop};
