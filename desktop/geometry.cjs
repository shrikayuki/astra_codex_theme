'use strict';
// Electron screen coordinates are device-independent pixels. Work areas may
// have a negative origin and can exclude docks on any of the four sides.
const scales = [75, 100, 125, 150, 200];
const edges = ['left', 'right', 'none'];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const whole = (n, fallback) => Number.isSafeInteger(n) ? n : fallback;

// Some compositors temporarily report a zero work area at startup or while
// detaching a monitor. Keep the pet recoverable until the next display event.
function workArea(display) {
  return [display?.workArea,display?.bounds].find(a => a?.width>1 && a?.height>1) ||
    {x:0,y:0,width:800,height:600};
}

function options(saved = {}) {
  if (!saved || typeof saved !== 'object') saved = {};
  const x = whole(saved.x, null), y = whole(saved.y, null);
  // v4.1 wrote "dark" even if the user never touched the portrait menu.
  // Migrate that old default once. Preserve new explicit choices on reload.
  const valid = ['off','light','dark','bright'].includes(saved.backdrop);
  const oldDefault = saved.backdrop==='dark' && saved.backdropVersion!==2;
  return {
    x, y,
    edge: edges.includes(saved.edge) ? saved.edge : 'none',
    size: scales.includes(saved.size) ? saved.size : 100,
    top: saved.top !== false, sound: saved.sound === true, bubbles: saved.bubbles !== false,
    snap: saved.snap !== false, pause: saved.pause === true, painted: saved.painted === true,
    shuffle: saved.shuffle !== false,
    backdropVersion:2, backdrop: valid && !oldDefault ? saved.backdrop : 'off'
  };
}

function geometry(area, size, anchor = {}, edge = 'none') {
  const ratio = Math.min(size / 100, area.width / 200, area.height / 250);
  const width = Math.floor(ratio * 200), height = Math.floor(ratio * 250);
  const minX = area.x, maxX = area.x + area.width - width;
  const minY = area.y, maxY = area.y + area.height - height;
  const x = edge === 'left' ? minX : edge === 'right' ? maxX : whole(anchor.x, maxX - 35);
  const y = whole(anchor.y, maxY - 28);
  return {x:clamp(x, minX, maxX), y:clamp(y, minY, maxY), width, height};
}
function resize(area, previous, size, edge) {
  const {width, height} = geometry(area, size);
  const x = Math.round(previous.x + (previous.width - width) * 0.5);
  const y = previous.y + previous.height - height;
  return geometry(area, size, {x, y}, edge);
}
function snap(area, box) {
  const left = box.x - area.x, right = area.x + area.width - box.x - box.width;
  return Math.min(left,right) > 20 ? 'none' : left <= right ? 'left' : 'right';
}
function pointer(box, pos) {
  const x = (pos.x - box.x) / box.width;
  const y = (pos.y - box.y) / box.height;
  return x >= 0 && x < 1 && y >= 0 && y < 1 ? {x, y} : null;
}
function accept(event, contents, url) {
  return Boolean(contents && !contents.isDestroyed() && event.sender === contents &&
    event.senderFrame && event.senderFrame === contents.mainFrame &&
    event.senderFrame.url === url);
}
module.exports = {options, workArea, geometry, resize, snap, pointer, accept, scales};
