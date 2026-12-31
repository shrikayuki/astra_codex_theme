'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const sharp=require('sharp');
const JSZip=require('jszip');
const {colors,nativeCodes,tracks,packs}=require('../theme/exports.cjs');
const {petArt,manifest:paintedManifest}=require('../pet/painted.cjs');
const {manifests,suggested}=require('../pet/catalog.cjs');
const root=path.resolve(__dirname,'../dist/site');
const load=file=>fs.readFileSync(path.join(root,file));
const hex=/^#[a-f0-9]{6}$/i;
const ids=['nebula','rose','aurora','lunar'];
function light(color){
  const [r,g,b]=color.slice(1).match(/../g).map(x=>Number.parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
function ratio(c,b){return (Math.max(light(b),light(c))+.05)/(Math.min(light(b),light(c))+.05)}
async function reopen(bytes,prefix){
  const z=await JSZip.loadAsync(bytes,{checkCRC32:true});
  const out={};
  for(const [name,f] of Object.entries(z.files)){
    assert(name.startsWith(prefix+'/'));
    assert.equal(name,f.unsafeOriginalName);
    assert(!/(?:^|\/)\.\.?\/|\\/.test(name));
    assert(!f.dir);
    assert(!/\.(exe|app|bat|dll|ini|cmd|ps1|sh|lnk|asar)$/i.test(name));
    out[name.slice(prefix.length+1)]=await f.async('nodebuffer');
  }
  return out;
}
async function dimensions(buf,w,h,format){
  const metadata=await sharp(buf).metadata();
  assert.deepEqual([metadata.width,metadata.height,metadata.format],[w,h,format]);
}
async function skins(){
  const a=await reopen(load('skins/Qunxing-Skin-Switcher.zip'),'qunxing');
  const b=await reopen(load('skins/Qunxing-Dream-Skin.zip'),'qunxing');
  for(const pkg of [a,b]){
    const manifest=JSON.parse(pkg['theme.json']);
    assert.equal(manifest.schemaVersion,1);
    assert.match(manifest.id,/^[a-z0-9-]+$/);
    assert.equal(manifest.name,'群星');
    assert.equal(Object.keys(manifest.colors).length,10);
    assert.equal(Object.keys(pkg).filter(n=>n.endsWith('.json')).length,1);
    assert(Object.values(pkg).reduce((s,buf)=>s+buf.length,0)<64*1024*1024);
    for(const key of (pkg===a?['hero','portrait','background','preview']:['image'])){
      const name=manifest[key];
      assert.match(name,/^[a-z0-9-]+\.(?:png|jpg|webp)$/);
      assert(pkg[name].length>0 && pkg[name].length<(key==='preview'?2:16)*1024*1024);
    }
  }
  const ma=JSON.parse(a['theme.json']),mb=JSON.parse(b['theme.json']);
  assert.equal(ma.id,'qunxing');assert.equal(mb.id,'preset-qunxing');
  assert.equal(ma.presentation.profile,'immersive');assert.equal(ma.presentation.tone,'dark');
  assert.equal(ma.presentation.copyAlign,'left');
  await dimensions(a[ma.hero],1280,380,'png');
  await dimensions(a[ma.background],1672,941,'png');
  await dimensions(a[ma.portrait],1086,1448,'png');
  assert(a[ma.background].equals(fs.readFileSync(path.resolve(__dirname,'../artwork/moonrise.png'))));
  assert(a[ma.portrait].equals(fs.readFileSync(path.resolve(__dirname,'../artwork/astral.png'))));
  await dimensions(a[ma.preview],640,360,'webp');
  await dimensions(b[mb.image],1920,1080,'jpeg');
}
async function pet(id,archive,kit){
  const p=await reopen(load(archive),id);
  assert.equal(Object.keys(p).length,2);
  const m=JSON.parse(p['pet.json']);
  assert.equal(m.id,id);
  if(kit){
    assert.deepEqual(m,[...manifests,paintedManifest].find(x=>x.id===id));
    for(const [file,bytes] of Object.entries(p)){
      assert(bytes.equals(kit['pet/'+id+'/'+file]));
    }
  }
  assert.equal(m.spritesheetPath,'spritesheet.webp');
  const webp=p[m.spritesheetPath];
  assert(webp.equals(load('pet/'+id+'/spritesheet.webp')));
  await dimensions(webp,1536,1872,'webp');
  const {data,info}=await sharp(webp).raw().toBuffer({resolveWithObject:true});
  assert.equal(info.channels,4);
  assert(webp.length<20*1024*1024);
  const expected=[6,8,8,4,5,8,6,6,6];
  assert.deepEqual(tracks.map(t=>t.length-1),expected);
  let n=0,margin=100;
  for(let r=0;r<9;r++){
    const hashes=new Set();
    for(let c=0;c<8;c++){
      let count=0;
      const hash=require('node:crypto').createHash('sha256');
      for(let y=0;y<208;y++){
        const start=((y+r*208)*1536+c*192)*4;
        hash.update(data.subarray(start,start+192*4));
        for(let x=0;x<192;x++){
          const alpha=data[start+4*x+3];
          if(alpha>0)count++;
          if(alpha>8)margin=Math.min(margin,x,y,191-x,207-y);
        }
      }
      if(c<expected[r]){
        assert(count>8000&&count<33000,`coverage ${r}/${c} ${count}`);
        n++;hashes.add(hash.digest('hex'));
      }else assert.equal(count,0,`non-empty unused frame ${r}/${c}`);
    }
    if(kit)assert.equal(hashes.size,expected[r],'movement '+id+' '+r);
    else assert(hashes.size>=4,'movement '+r);
  }
  assert.equal(n,57);assert(margin>=5);
  console.log('Pet:',id,n,'frames, min margin',margin,'px, unused cells fully transparent');
}
function colorTest(){
  let min=100;
  assert.deepEqual(colors.map(x=>x.id),ids);
  for(const t of colors){
    for(const os of ['Windows','macOS']){
      const str=load('theme/'+os+'/qunxing-'+t.id+'.txt').toString();
      assert.equal(str,nativeCodes[os][t.id]);assert.match(str,/^codex-theme-v1:\{[^\n\r]+\}$/);
      const body=JSON.parse(str.slice('codex-theme-v1:'.length));
      assert.deepEqual(Object.keys(body).sort(),['codeThemeId','theme','variant']);
      assert.deepEqual(Object.keys(body.theme).sort(),['accent','contrast','fonts','ink','opaqueWindows','semanticColors','surface']);
      assert.equal(body.variant,t.id==='lunar'?'light':'dark');
      assert.equal(body.codeThemeId,{nebula:'tokyo-night',rose:'tokyo-night',aurora:'nord',lunar:'github-light'}[t.id]);
      for(const val of Object.values(body.theme.fonts))assert.equal(typeof val,'string');
      assert.equal(typeof body.theme.opaqueWindows,'boolean');
      assert(body.theme.contrast>=0&&body.theme.contrast<=100);
      for(const fg of [t.ink,t.accent,t.secondary,t.muted,t.highlight,...Object.values(t.semanticColors)]){
        for(const bg of [t.surface,t.panel,t.panelAlt]){
          assert.match(fg,hex);assert.match(bg,hex);
          const value=ratio(fg,bg);min=Math.min(value,min);
          assert(value>=4.5,`${fg} ${bg} ${value}`);
        }
      }
    }
    const win=JSON.parse(load('terminal/Windows-Terminal/qunxing-'+t.id+'.json'));
    assert.equal(win.name,'Qunxing '+t.id);
    assert.equal(Object.keys(win).length,21);
    assert.equal(win.foreground,t.ink);assert.equal(win.background,t.surface);
    for(const [key,val] of Object.entries(win))if(key!=='name')assert.match(val,hex);
  }
  console.log('Eight native strings and Windows Terminal palettes. Minimum base text contrast',min.toFixed(2));
}
async function run(){
  colorTest();
  const bundle=await reopen(load('Qunxing-Codex.zip'),'Qunxing');
  assert(!('companion.html' in bundle),'internal host page duplicated in the user-facing kit');
  const embedded=page=>page.toString()
    .replace('<script src="media/illustrations.js"></script>','')
    .replace("script-src 'self' 'unsafe-inline';","script-src 'unsafe-inline';")
    .replace('/* shared illustrations */',()=>bundle['media/illustrations.js'].toString());
  assert.equal((bundle['media/illustrations.js'].toString().match(/data:image\/webp;base64,/g)||[]).length,63);
  for(const [file,bytes] of Object.entries(bundle)){
    if(['index.html','qunxing.html'].includes(file)){
      assert(bytes.toString().includes('<html data-local-kit'));
      assert(bytes.length<3*1024*1024,'Repeated image data in '+file);
      assert(embedded(bytes).replace('<html data-local-kit','<html')===load(file).toString(),file+' did not round-trip');
    }else assert(bytes.equals(load(file)),file+' differs');
  }
  assert.equal(Object.keys(bundle).filter(p=>p.startsWith('theme/')).length,8);
  assert.equal(Object.keys(bundle).filter(p=>p.startsWith('wallpapers/')).length,14);
  for(const name of ['starlight','orbit','captain','hug','momo','sweet','dream','cruise','astral','moonrise']){
    const original=fs.readFileSync(path.join(__dirname,'../artwork/'+name+'.png'));
    assert(bundle['wallpapers/'+name+'.png'].equals(original));
    assert(bundle['media/'+name+'.webp'].length>0);
  }
  for(const id of ['flight','oops','inspect','launch']){
    const key='wallpapers/extras/'+id+'.png';
    assert(bundle[key].equals(fs.readFileSync(path.join(__dirname,'../artwork/'+id+'.png'))));
  }
  const cli=await reopen(load('Qunxing-CLI.zip'),'terminal');
  for(const [file,bytes] of Object.entries(cli))if(file!=='README.txt')assert(bytes.equals(bundle['terminal/'+file]));
  execFileSync('python3',['-c',`
from pathlib import Path
import plistlib
files=list(Path('.').glob('terminal/*/*'))
assert len(files)==12
for f in files:
    if f.suffix=='.json': continue
    d=plistlib.loads(f.read_bytes())
    if f.suffix=='.tmTheme':
        assert len(d['settings'])>=18
        assert d['settings'][0]['settings']['background'].startswith('#')
        assert any('markup.inserted' in rule.get('scope','') for rule in d['settings'])
    elif f.suffix=='.itermcolors':
        assert all(('Ansi %d Color'%n) in d for n in range(16))
        for c in d.values():
            assert all(0<=c[ch+' Component']<=1 for ch in ('Red','Green','Blue','Alpha'))
    else: raise AssertionError(f)
`],{cwd:root});
  await skins();
  const moe=await reopen(load('Qunxing-Moe.zip'),'Qunxing');
  assert.equal(Object.keys(moe).length,17);
  assert(moe['qunxing.html'].toString()===embedded(bundle['qunxing.html']),'Standalone room differs from offline room');
  assert(moe['README.txt'].equals(bundle['pet/README.txt']));
  assert(moe['captain.png'].equals(fs.readFileSync(path.resolve(root,'../../artwork/captain.png'))));
  assert((await sharp(moe['captain.png']).metadata()).hasAlpha);
  await pet(petArt.id,petArt.id+'.zip',moe);
  const menu=new Set();
  for(const {id,actions} of packs){
    await pet(id,id+'.zip',moe);
    for(const file of ['pet.json','spritesheet.webp']){
      const key='pet/'+id+'/'+file;
      assert(bundle[key].equals(moe[key]));
    }
    for(const [name,ms,line] of actions){
      assert(!menu.has(name));menu.add(name);
      assert(Number.isInteger(ms)&&ms>=1000&&line.length>3);
      assert(moe['README.txt'].toString().includes(name));
    }
  }
  assert.equal(menu.size,54);
  const starter=await reopen(load('Qunxing-Mix.zip'),'qunxing-mix');
  assert.equal(Object.keys(starter).length,2);
  assert.equal(JSON.parse(starter['pet.json']).id,'qunxing-mix');
  const defaultTexture=starter['spritesheet.webp'];
  await dimensions(defaultTexture,1536,1872,'webp');
  for(const [target,i] of suggested.entries()){
    const source='pet/'+packs[Math.floor(i/9)].id+'/spritesheet.webp';
    const slice=async(b,row)=>sharp(b).extract({left:0,top:row*208,width:1536,height:208}).extractChannel('alpha').raw().toBuffer();
    assert((await slice(defaultTexture,target)).equals(await slice(moe[source],i%9)));
  }
  console.log('Moe ZIP cross-checked against full theme and seven mini packs.');
  console.log('Round-trip OK:',Object.keys(bundle).length,'files, CLI package, 2 skin manifests, 12 terminal schemes, all images');
}
run().catch(e=>{console.error(e);process.exitCode=1});
