'use strict';
// Package only the reviewed source files and the exact verified Electron
// runtime. No downloader, postinstall, auto-update or desktop autostart.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const JSZip = require('jszip');
const sharp = require('sharp');
const { emblem } = require('../ui/art.cjs');
const desktop = path.resolve(__dirname, '../desktop');
const output = path.resolve(__dirname, '../dist');
const { devDependencies:{electron} } = require('../desktop/package.json');
const checksums = {
  'win32-x64':'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600',
  'linux-x64':'274b637d90afc70e027efac2423161769b4ccc953c3af248d0287af6e6fe5d4c'
};
const sourceFiles = ['package.json','main.cjs','preload.cjs','geometry.cjs','relay.cjs','pulse.cjs','hooks.cjs'];
const date = new Date(2026, 0, 1);
const sha256 = buffer => createHash('sha256').update(buffer).digest('hex');

async function assets(html) {
  assert.match(html.toString(), /\bdesktop-buddy\b/, 'Build the standalone companion.html first.');
  assert.match(html.toString(), /\bqunxingDesktop\b/);
  const iconArt = emblem.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" ')
    .replace('<defs>', '<rect width="60" height="60" rx="15" fill="#281f52"/><defs>');
  const labels = require('../desktop/menu.cjs');
  assert.equal(labels.packs.flatMap(p=>p.actions).length,54);
  assert.equal(labels.paintings.length,9);
  return {
    ...Object.fromEntries(sourceFiles.map(name => [name, fs.readFileSync(path.join(desktop,name))])),
    'menu.json':Buffer.from(JSON.stringify(labels,null,2) + '\n'),
    'companion.html':html,
    'icon.png':await sharp(Buffer.from(iconArt)).png().toBuffer()
  };
}
function platformName(target) {
  return target === 'source' ? 'Qunxing-Desktop-Source' :
    target === 'win32-x64' ? 'Qunxing-Windows-x64' : 'Qunxing-Linux-x64';
}
function archiveInfo(target) {
  const name = platformName(target);
  const prefix = name + '/';
  const appPath = prefix + (target === 'source' ? '' : 'resources/app/');
  const binary = target === 'win32-x64' ? 'Qunxing.exe' : 'Qunxing';
  return { name, prefix, appPath, binary };
}
function runtimeName(target) {
  return 'electron-v' + electron + '-' + target + '.zip';
}
function runtimeBytes(target) {
  assert(Object.hasOwn(checksums,target),'Unsupported platform');
  const file = runtimeName(target);
  const cache = process.env.QUNXING_ELECTRON_CACHE || path.resolve(__dirname,'../.cache/electron');
  const dest = path.join(cache,file);
  if (!fs.existsSync(dest)) throw Error('Save the official runtime to ' + dest + '\nhttps://github.com/electron/electron/releases/download/v' + electron + '/' + file);
  const bytes = fs.readFileSync(dest);
  assert.equal(sha256(bytes),checksums[target], 'Electron runtime checksum mismatch');
  return bytes;
}
async function portable(target, files, out = output) {
  assert(target==='source' || Object.hasOwn(checksums,target),'Unknown desktop target');
  const {name, prefix, appPath, binary} = archiveInfo(target);
  const pkg = new JSZip();
  if (target !== 'source') {
    const vendor = await JSZip.loadAsync(runtimeBytes(target));
    for (const [key, entry] of Object.entries(vendor.files)) {
      if (key === 'resources/default_app.asar' || entry.dir) continue;
      assert.equal(key,entry.unsafeOriginalName);
      const local = key === 'electron' || key === 'electron.exe' ? binary : key;
      const dest = prefix + local;
      assert(!pkg.files[dest]);
      // Keep original Unix mode bits, including +x on the Chromium helper.
      // Reusing the entries also preserves the precompressed runtime bytes.
      pkg.files[dest] = entry;
    }
    for (const name of ['LICENSE','LICENSES.chromium.html',binary]) assert(pkg.file(prefix+name));
  }
  function add(filename, data) {
    assert(!pkg.file(filename), filename);
    pkg.file(filename,data,{date,createFolders:false,unixPermissions:0o100644});
  }
  const instructions = fs.readFileSync(path.join(desktop,'README.md'),'utf8');
  add(prefix+'README.md',instructions);
  if (target === 'source') add(prefix+'package-lock.json',fs.readFileSync(path.join(desktop,'package-lock.json')));
  if (target !== 'source') {
    const hint = '群星 · GPT 龙娘桌宠\r\n请先全部解压，运行 ' + binary +
      '。拖动以移动，点击互动，右键选择动作和设置。\r\n默认不改动 Codex。可选的本地事件联动和移除方式见 README.md。\r\n';
    add(prefix+'README.txt','\ufeff'+hint);
  }
  for (const [key,data] of Object.entries(files)) add(appPath+key,data);
  const bytes = await pkg.generateAsync({
    type:'nodebuffer', platform:target === 'win32-x64' ? 'DOS':'UNIX',
    compression:'DEFLATE', compressionOptions:{level:8}
  });
  const check = await JSZip.loadAsync(bytes);
  for (const [key,data] of Object.entries(files)) {
    assert((await check.file(appPath+key).async('nodebuffer')).equals(data),key);
  }
  if (target === 'linux-x64') assert(check.file(prefix+binary).unixPermissions & 0o100);
  fs.mkdirSync(out,{recursive:true});
  const file = path.join(out,name+'.zip');
  fs.writeFileSync(file,bytes);
  console.log(name,bytes.length,'bytes',sha256(bytes));
  return file;
}
async function main() {
  const args = process.argv.slice(2);
  const files = await assets(fs.readFileSync(path.join(output,'site/companion.html')));
  for (const target of args.length ? args : ['source','win32-x64','linux-x64']) {
    await portable(target,files);
  }
}
if (require.main === module) main().catch(error => {console.error(error);process.exitCode=1;});
module.exports = {portable,assets,archiveInfo,runtimeName,runtimeBytes,sha256};
