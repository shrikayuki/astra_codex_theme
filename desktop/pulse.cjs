'use strict';
// This is the *entire* handler installed into CODEX_HOME. Codex sends its
// event payload on stdin. Drain that stream unexamined; the phase is a
// constant CLI argument chosen by the hook configuration, never by a prompt.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const phases = ['idle', 'thinking', 'tool', 'waiting', 'done', 'interrupt', 'rest'];
const location = () => path.join(os.homedir(), '.qunxing-codex', 'phase');
function emit(phase) {
  if (!phases.includes(phase)) return;
  const file = location();
  const folder = path.dirname(file);
  const scratch = path.join(folder, 'pulse-' + randomUUID());
  try {
    if (!fs.lstatSync(folder).isDirectory()) return;
    fs.writeFileSync(scratch, phase, { mode:0o600, flag:'wx' });
    fs.renameSync(scratch, file);
  } catch {
    // A read-only folder or a sleeping computer must never affect a task.
    try { fs.unlinkSync(scratch); } catch {}
  }
}
if (require.main === module) {
  process.stdin.on('error', () => {});
  process.stdin.resume();
  emit(process.argv[2]);
  process.stdout.write('{}\n');
}
module.exports = { phases, location, emit };
