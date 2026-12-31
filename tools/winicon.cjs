'use strict';
// Windows Explorer reads an RT_GROUP_ICON with one RT_ICON per resolution.
// Go links the architecture-specific resource objects from the staging dir.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const sizes = [16,32,48,256];

async function stage(dir) {
  const mask = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="760" height="760"><circle cx="380" cy="380" r="380" fill="white"/></svg>');
  const face = await sharp(path.join(__dirname,'../artwork/captain.png'))
    .extract({left:145,top:0,width:760,height:760}).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
  const icons = await Promise.all(sizes.map(n=>sharp(face).resize(n).png({compressionLevel:9}).toBuffer()));
  const group = Buffer.alloc(6 + 14*icons.length);
  group.writeUInt16LE(1,2);
  group.writeUInt16LE(icons.length,4);
  icons.forEach((png,i)=>{
    const p = 6 + i*14;
    group[p] = group[p+1] = sizes[i] % 256;
    group.writeUInt16LE(1,p+4);
    group.writeUInt16LE(32,p+6);
    group.writeUInt32LE(png.length,p+8);
    group.writeUInt16LE(i+1,p+12);
  });

  // PE resource tree: type → numeric ID → neutral language → data entry.
  const blobs = [...icons,group];
  const groups = 32+16+8*icons.length, langs = groups+24, entries = langs+24*blobs.length;
  const tree = Buffer.alloc(entries+16*blobs.length);
  function directory(at,ids,child) {
    tree.writeUInt16LE(ids.length,at+14);
    ids.forEach((id,i)=>{
      tree.writeUInt32LE(id,at+16+8*i);
      tree.writeUInt32LE(0x80000000+child(i),at+20+8*i);
    });
  }
  directory(0,[3,14],i=>i===0?32:groups);
  directory(32,icons.map((_,i)=>i+1),i=>langs+24*i);
  directory(groups,[1],()=>langs+24*icons.length);
  const chunks = [tree];
  let length = tree.length;
  blobs.forEach((b,i)=>{
    const lang = langs+24*i, data = entries+16*i;
    tree.writeUInt16LE(1,lang+14);
    tree.writeUInt32LE(data,lang+20);
    tree.writeUInt32LE(length,data);
    tree.writeUInt32LE(b.length,data+4);
    const padding = Buffer.alloc((-b.length)&3);
    chunks.push(b,padding);
    length += b.length+padding.length;
  });

  // One read-only COFF section and one static symbol. ADDR32NB relocations
  // let the Go linker turn the data offsets into image-relative addresses.
  for (const [arch,machine,addr32nb] of [['amd64',0x8664,3],['arm64',0xaa64,2]]) {
    const head = Buffer.alloc(60), reloc = Buffer.alloc(10*blobs.length), symbol = Buffer.alloc(22);
    head.writeUInt16LE(machine,0); head.writeUInt16LE(1,2);
    head.writeUInt32LE(60+length+reloc.length,8); head.writeUInt32LE(1,12);
    head.write('.rsrc',20); head.writeUInt32LE(length,36);
    head.writeUInt32LE(60,40); head.writeUInt32LE(60+length,44);
    head.writeUInt16LE(blobs.length,52); head.writeUInt32LE(0x40300040,56);
    blobs.forEach((_,i)=>{
      reloc.writeUInt32LE(entries+16*i,i*10);
      reloc.writeUInt16LE(addr32nb,i*10+8);
    });
    symbol.write('.rsrc'); symbol.writeUInt16LE(1,12); symbol[16]=3;
    symbol.writeUInt32LE(4,18); // Empty COFF string table.
    fs.writeFileSync(path.join(dir,'icon_windows_'+arch+'.syso'),Buffer.concat([head,...chunks,reloc,symbol]));
  }
}
module.exports = {stage};
