'use strict';
// Build a self-contained, offline gallery. Codex receives the original atlas
// at the release URL, never the smaller two-strip preview shown in this page.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const JSZip=require('jszip');
const {packs,tracks,suggested}=require('../pet/catalog.cjs');
const {petArt}=require('../pet/painted.cjs');
const {nativeCodes}=require('../theme/exports.cjs');
const {version}=require('../package.json');
const root=path.resolve(__dirname,'..');
const dest=path.join(root,'dist');
const site=path.join(dest,'site');
const release=`https://github.com/shrikayuki/astra_codex_theme/releases/download/v${version}`;
// The immutable seven native atlases and the recommended mix are unchanged.
// Reuse their existing public files instead of publishing 16 more duplicates.
const nativeRelease=release.slice(0,release.lastIndexOf('/'))+'/v4.2.0';
const output=path.join(dest,'Qunxing-Pets.html');
const choices=[
  ['star', [3,2],'190,159,255'],
  ['hug',  [2,6],'255,148,207'],
  ['sweet',[0,4],'255,184,140'],
  ['momo', [0,7],'170,177,255'],
  ['dream',[0,8],'142,179,255'],
  ['orbit',[0,1],'116,229,234'],
  ['art',  [7,3],'243,177,255'],
  ['mix',  [7,8],'255,195,117']
];
const all=packs.flatMap(pack=>pack.actions);
const mixed={id:'qunxing-mix',name:'混搭',actions:suggested.map(i=>all[i])};
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const webp=bytes=>'data:image/webp;base64,'+bytes.toString('base64');
const icon=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`;

async function preview(bytes,row){
  const width=192*(tracks[row].length-1);
  return sharp(bytes).extract({left:0,top:208*row,width,height:208})
    .webp({quality:86,alphaQuality:96,effort:4}).toBuffer();
}

async function card([key,rows,color],zip){
  const id='qunxing-'+key;
  const pack=[...packs,petArt,mixed].find(item=>item.id===id);
  const read=file=>pack===mixed?zip.file(id+'/'+file).async('nodebuffer'):fs.readFileSync(path.join(site,'pet',id,file));
  const info=JSON.parse(await read('pet.json'));
  assert.equal(info.id,id);
  assert.equal(info.displayName,'群星 · '+pack.name);
  assert.equal(info.spritesheetPath,'spritesheet.webp');
  const bytes=await read(info.spritesheetPath);
  const meta=await sharp(bytes).metadata();
  assert.deepEqual([meta.format,meta.width,meta.height,meta.hasAlpha],['webp',1536,1872,true],id);
  fs.writeFileSync(path.join(dest,'pets',id+'.webp'),bytes);

  const strips=await Promise.all(rows.map(async(row,i)=>{
    const label=escapeText(pack.actions[row][0]);
    const times=tracks[row].slice(1);
    const data=webp(await preview(bytes,row));
    return `<img ${i?'hidden ':''}alt="" data-label="${label}" data-row="${row}" data-times="${times.join(',')}" style="width:${100*times.length}%" src="${data}">`;
  }));
  const url=`${nativeRelease}/${id}.webp`;
  const install=`codex://pets/install?name=${encodeURIComponent(info.displayName)}&amp;imageUrl=${encodeURIComponent(url)}`;
  const download=`${nativeRelease}/${pack===mixed?'Qunxing-Mix':id}.zip`;
  const name=escapeText(pack.name);
  return `<article id="${id}" style="--tint:${color}">
    <button class="preview" type="button" title="点一下换动作" aria-label="${name}，换动作">
      <span class="stage"><span class="film">${strips.join('')}</span></span>
      <span class="caption"><strong>${name}</strong><span class="move"><span>${escapeText(pack.actions[rows[0]][0])}</span>${icon('swap')}</span></span>
    </button>
    <div class="buttons">
      <a class="install" href="${install}" aria-label="安装群星 · ${name}到 Codex">安装到 Codex ${icon('launch')}</a>
      <a class="download" href="${download}" aria-label="下载${name} ZIP" title="手动安装，下载${name} ZIP" target="_blank" rel="noopener noreferrer">${icon('download')}<span>ZIP</span></a>
    </div>
  </article>`;
}

async function build(){
  fs.mkdirSync(path.join(dest,'pets'),{recursive:true});
  const mix=await JSZip.loadAsync(fs.readFileSync(path.join(site,'Qunxing-Mix.zip')),{checkCRC32:true});
  const theme=fs.readFileSync(path.join(site,'theme','Windows','qunxing-nebula.txt'),'utf8').trim();
  assert.equal(theme,nativeCodes.Windows.nebula);
  const art=(file,width)=>sharp(path.join(root,'artwork',file+'.png'))
    .resize({width,withoutEnlargement:true}).webp({quality:89,effort:4}).toBuffer();
  const [sky,mascot]=await Promise.all([art('orbit',1560),art('astral',560)]);
  const cards=[];
  for(const choice of choices)cards.push(await card(choice,mix));
  const template=fs.readFileSync(path.join(root,'installer','pets.html'),'utf8');
  const values={RELEASE:release,SKY:webp(sky),CAPTAIN:webp(mascot),CARDS:cards.join('\n'),THEME:escapeText(theme)};
  const page=template.replace(/__([A-Z]+)__/g,(_,name)=>{
    assert(Object.hasOwn(values,name),'Unknown slot '+name);
    return values[name];
  });
  fs.writeFileSync(output,page);
  console.log('Built',path.relative(root,output),`(${(Buffer.byteLength(page)/1048576).toFixed(2)} MiB), ${cards.length} original WebP atlases.`);
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1});
module.exports={build,preview,output};
