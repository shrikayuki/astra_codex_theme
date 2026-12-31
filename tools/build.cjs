'use strict';
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const JSZip=require('jszip');
const {colors,nativeCodes,switcher,dream,tracks,packs}=require('../theme/exports.cjs');
const {prompts,art,quotes}=require('../theme/content.cjs');
const {terminalFiles}=require('../theme/terminal.cjs');
const {petArt,manifest}=require('../pet/painted.cjs');
const shell=require('../ui/shell.cjs');
const {engine,documentPage}=require('./companion.cjs');
const {emblem}=require('../ui/art.cjs');

const root=path.resolve(__dirname,'..');
const output=path.join(root,'dist');
const web=path.join(output,'site');
const read=name=>fs.readFileSync(path.join(root,name));
const text=name=>read(name).toString();
const json=v=>JSON.stringify(v,null,2)+'\n';
const write=(name,value)=>{
  const p=path.join(web,name);
  fs.mkdirSync(path.dirname(p),{recursive:true});
  fs.writeFileSync(p,value);
};
async function zip(entries,prefix=''){
  const file=new JSZip();
  for(const [key,value] of Object.entries(entries)){
    const compressed=/\.(?:webp|png|jpg|zip)$/i.test(key);
    file.file(prefix+key,value,{date:new Date('2026-01-01T00:00:00Z'),createFolders:false,
      compression:compressed?'STORE':'DEFLATE',compressionOptions:{level:9}});
  }
  return file.generateAsync({type:'nodebuffer',platform:'DOS'});
}
// The suggested selection keeps each action in its native row. Reuse the
// exact lossless texels of those rows to provide an immediate one-pet install.
async function starter(companions){
  const {suggested}=require('../pet/catalog.cjs');
  const names=[],tiles=[];
  for(const [target,index] of suggested.entries()){
    const pack=packs[Math.floor(index/9)],row=index%9;
    if(target!==row)throw Error('Starter rows must keep their native frame counts');
    names.push(pack.actions[row][0]);
    const sheet=companions['pet/'+pack.id+'/spritesheet.webp'];
    const input=await sharp(sheet).extract({left:0,top:row*208,width:1536,height:208}).png().toBuffer();
    tiles.push({input,left:0,top:target*208});
  }
  const data=await sharp({create:{width:1536,height:1872,channels:4,background:'#0000'}})
    .composite(tiles).webp({lossless:true,effort:5}).toBuffer();
  const manifest={id:'qunxing-mix',displayName:'群星 · 混搭',description:names.join('、')+'。',spritesheetPath:'spritesheet.webp'};
  return zip({'pet.json':json(manifest),'spritesheet.webp':data},'qunxing-mix/');
}
async function main(){
  const release='https://github.com/shrikayuki/astra_codex_theme/releases/download/v'+require('../package.json').version;
  const data={colors,nativeCodes,prompts,art,quotes,tracks,packs,petArt,release};
  const room=await require('./room.cjs').buildRoom();
  const player=engine();
  const ui={
    'companion.html':documentPage(player),
    'qunxing.html':room,
    'index.html':shell({css:text('ui/main.css')+'\n'+text('ui/panels.css')+'\n'+text('ui/mobile.css')+'\n'+text('ui/studio.css')+'\n'+text('ui/buddy.css'),js:[text('ui/app.js'),text('ui/studio.js'),player].join('\n;\n'),data}),
    'media/emblem.svg':emblem.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')
  };
  await Promise.all(art.map(async ({id})=>{
    const file='media/'+id+'.webp';
    if(process.argv.includes('--ui') && fs.existsSync(path.join(web,file)))return;
    ui[file]=await sharp(read('artwork/'+id+'.png')).webp({quality:94,effort:5}).toBuffer();
  }));
  for(const [file,body] of Object.entries(ui))write(file,body);
  if(process.argv.includes('--ui'))return;
  const companions=await require('./mochi.cjs').renderPacks();
  companions['pet/'+petArt.id+'/pet.json']=json(manifest);
  companions['pet/'+petArt.id+'/spritesheet.webp']=await require('./painted.cjs').paintedSheet();
  write('Qunxing-Mix.zip',await starter(companions));
  const petInstructions='\ufeff'+text('pet/README.txt').trim().replaceAll('\n','\r\n')+'\r\n';
  const chibi={'captain.png':read('artwork/captain.png'),...companions};
  const localRoom=room.replace('<html lang=', '<html data-local-kit lang=');
  write('Qunxing-Moe.zip',await zip({
    'README.txt':petInstructions, 'qunxing.html':localRoom, ...chibi
  },'Qunxing/'));
  for(const pack of [...packs,petArt]){
    const single={};
    for(const key of ['pet.json','spritesheet.webp'])single[key]=companions['pet/'+pack.id+'/'+key];
    write(pack.id+'.zip',await zip(single,pack.id+'/'));
  }

  const wallpaper=read('artwork/moonrise.png');
  // Encode the engine-specific display sizes from the original, unmodified art.
  const [mini,wallpaperJpeg,heroWide]=await Promise.all([
    sharp(wallpaper).resize(640,360).webp({quality:93}).toBuffer(),
    sharp(wallpaper).resize(1920,1080).jpeg({quality:97,chromaSubsampling:'4:4:4'}).toBuffer(),
    sharp(wallpaper).resize(1280,380,{fit:'cover',position:'north'}).png().toBuffer()
  ]);
  const switchPack={'theme.json':json(switcher),'hero.png':heroWide,'ambient-background.png':wallpaper,
    'portrait-card.png':read('artwork/astral.png'),'preview.webp':mini};
  const dreamPack={'theme.json':json(dream),'background.jpg':wallpaperJpeg};
  const terminal=terminalFiles();
  const files={
    ...ui,...companions,
    'pet/README.txt':petInstructions,
    'README.txt':'\ufeff'+text('theme/使用说明.txt').trim().replaceAll('\n','\r\n')+'\r\n',
    'skins/Qunxing-Skin-Switcher.zip':await zip(switchPack,'qunxing/'),
    'skins/Qunxing-Dream-Skin.zip':await zip(dreamPack,'qunxing/'),
    ...Object.fromEntries(art.map(({id})=>['wallpapers/'+id+'.png',read('artwork/'+id+'.png')])),
    ...Object.fromEntries(['flight','oops','inspect','launch'].map(id=>['wallpapers/extras/'+id+'.png',read('artwork/'+id+'.png')]))
  };
  for(const t of colors)for(const os of Object.keys(nativeCodes))
    files['theme/'+os+'/qunxing-'+t.id+'.txt']=nativeCodes[os][t.id];
  for(const [k,v] of Object.entries(terminal))files['terminal/'+k]=v;
  for(const [file,body] of Object.entries(files))write(file,body);
  files['qunxing.html']=localRoom;
  files['index.html']=ui['index.html'].replace('<html lang=', '<html data-local-kit lang=');
  // The desktop host still needs its self-contained page. In the complete
  // offline bundle, share the two pages' 63 image tables as one local script.
  delete files['companion.html'];
  const drawings = require('./room.cjs').artData();
  files['media/illustrations.js'] = drawings;
  write('media/illustrations.js',drawings);
  for(const name of ['index.html','qunxing.html']){
    if(!files[name].includes(drawings))throw Error('No illustration tables in '+name);
    files[name]=files[name].replace(drawings,'/* shared illustrations */')
      .replace("script-src 'unsafe-inline';","script-src 'self' 'unsafe-inline';")
      .replace('<script>','<script src="media/illustrations.js"></script><script>');
  }
  write('Qunxing-Codex.zip',await zip(files,'Qunxing/'));

  write('Qunxing-CLI.zip',await zip({...terminal,'README.txt':files['README.txt']},'terminal/'));
  console.log('Built '+Object.keys(files).length+' files at '+web);
}
main().catch(error=>{console.error(error);process.exitCode=1});
