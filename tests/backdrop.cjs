'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {artwork,stage,source,digest,executable,architectures,compile,go}=require('../tools/backdrop.cjs');

async function main(){
  const {input,png}=await artwork();
  const info=await sharp(png).metadata();
  assert(info.width<=840&&info.height<=1120);
  assert.deepEqual([info.format,info.depth,info.channels,info.hasAlpha],['png','uchar',4,true]);
  console.log('Embedded RGBA:',path.basename(input),info.width,info.height,digest(png));

  // Review the helper itself, excluding the standard library's own imports.
  const code=fs.readdirSync(source).filter(name=>name.endsWith('.go')&&!name.endsWith('_test.go'))
    .map(name=>fs.readFileSync(path.join(source,name),'utf8')).join('\n');
  assert(!/(?:SetWindowsHookEx|SetWinEventHook|GetWindowText|GetKeyState|GetAsyncKeyState|GetCursorPos|ReadProcessMemory|WriteProcessMemory|PrintWindow|BitBlt|GetDC|SendInput|SetForegroundWindow|SetFocus|EnumWindows|RegSetValue|ShellExecute|OpenClipboard|SetCapture|CreateRemoteThread)/.test(code));
  assert(!/"(?:net(?:\/[^"]*)?|os\/exec)"/.test(code));
  assert(code.includes('processQueryLimitedInformation = 0x1000'));
  assert(code.includes('exNoActivate|exLayered|exTransparent|exToolWindow'));
  assert(code.includes('os.Stdin'));

  const cwd=stage(png);
  try{
    console.log(go(cwd,['test','-trimpath','-mod=readonly','-count=1','-p','2','-v','.']));
    for(const [cpu,arch] of Object.entries(architectures)){
      go(cwd,['vet','-p','2','-mod=readonly','.'],{GOOS:'windows',GOARCH:arch});
      const file=executable(cpu);
      const bytes=fs.readFileSync(file);
      const rebuilt=path.join(cwd,'check-'+cpu+'.exe');
      compile(cwd,arch,rebuilt);
      assert(bytes.equals(fs.readFileSync(rebuilt)),'Rebuilding from source did not reproduce '+cpu);
      assert.equal(bytes.toString('ascii',0,2),'MZ');
      const offset=bytes.readUInt32LE(0x3c);
      assert.equal(bytes.readUInt32LE(offset),0x4550);
      assert.equal(bytes.readUInt16LE(offset+4),arch==='amd64'?0x8664:0xaa64);
      assert.equal(bytes.readUInt16LE(offset+24),0x20b,'PE32+');
      assert.equal(bytes.readUInt16LE(offset+24+68),2,'Windows GUI');
      assert(bytes.includes(png),'Release uses a different portrait');
      const data=go(cwd,['version','-m',file]);
      for(const item of ['GOOS=windows','GOARCH='+arch,'CGO_ENABLED=0'])assert(data.includes(item),item);
      for(const proc of ['UpdateLayeredWindow','CreateDIBSection','GetForegroundWindow','GetClassNameW',
        'GetClientRect','GetDpiForWindow','QueryFullProcessImageNameW','GetWindowThreadProcessId','IsIconic']){
        assert(bytes.includes(Buffer.from(proc)),proc);
      }
      console.log(cpu,'Reproducible Windows GUI, vet and portrait OK',digest(bytes));
    }
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
}
main().catch(error=>{console.error(error);process.exitCode=1});
