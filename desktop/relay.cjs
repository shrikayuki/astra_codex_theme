'use strict';
// This is the only point of contact with hooks. No CODEX_HOME access is
// needed in the Electron process. The final phase wins across local windows.
const fs = require('node:fs');
const path = require('node:path');
const { phases, location } = require('./pulse.cjs');
function readPhase(file = location()) {
  try {
    const folder = path.dirname(file);
    if (!fs.lstatSync(folder,{throwIfNoEntry:false})?.isDirectory()) return null;
    const stat = fs.lstatSync(file,{throwIfNoEntry:false});
    if (!stat?.isFile() || stat.nlink !== 1 || stat.size > 12 || stat.size < 4) return null;
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    try {
      const value = Buffer.alloc(13);
      const n = fs.readSync(fd,value,0,value.length,0);
      const phase = value.toString('utf8',0,n);
      return phases.includes(phase) ? {phase, at:stat.mtimeMs} : null;
    } finally { fs.closeSync(fd); }
  } catch { return null; }
}
function watcher(report, now = Date.now, read = readPhase) {
  let received = now() - 12000;
  let idleAt = 0;
  return () => {
    const event = read(), time = now();
    if (event && event.at > received && event.at <= time + 1000) {
      received = event.at;
      const ttl = {done:5200, interrupt:6400, rest:45000, idle:0, waiting:600000};
      idleAt = event.phase === 'idle' ? 0 : time + (ttl[event.phase] ?? 180000);
      report(event.phase);
    } else if (idleAt && time >= idleAt) {
      idleAt = 0;
      report('idle');
    }
  };
}
module.exports = { watcher, readPhase };
