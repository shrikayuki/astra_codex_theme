'use strict';
// The isolated renderer gets no Node, file, shell or arbitrary IPC access.
const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('qunxingDesktop', {
  // Only startup display options cross this bridge. No file access or paths.
  config: {
    painted: process.argv.includes('--qunxing-art=1'),
    shuffle: !process.argv.includes('--qunxing-shuffle=0')
  },
  drag(stage) {
    if (['start', 'move', 'end'].includes(stage)) ipcRenderer.send('qx:drag', stage);
  },
  hit(on) {
    if (typeof on === 'boolean') ipcRenderer.send('qx:hit', on);
  },
  menu() { ipcRenderer.send('qx:menu'); },
  quit() { ipcRenderer.send('qx:quit'); },
  onEvent(handle) {
    if (typeof handle !== 'function') return;
    const listener = (_event, message) => handle(message);
    ipcRenderer.on('qx:event', listener);
    return () => ipcRenderer.removeListener('qx:event', listener);
  }
});
