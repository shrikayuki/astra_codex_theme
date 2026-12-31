'use strict';
// Reuse the offline player's compact WebPs. Ship one image per animation,
// with a small position track sampled from the same choreography as the UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cels = require('./cels.cjs');
const paintings = require('./painted.cjs');
const {packs} = require('../pet/catalog.cjs');
const {pose} = require('../pet/moves.cjs');
const {petArt, illustration} = require('../pet/painted.cjs');

function track(id, [name, duration], original) {
  // 72 is a multiple of all four cycles (6, 8, 9 and 12 frames).
  const count = duration > 3000 ? 144 : 72;
  const samples = [];
  let width, height;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    let x, y, frame;
    if (original) {
      // Only the position of the complete portrait changes in the art mode.
      // The stars and hearts are already part of the other 54 motion sheets.
      const drawing = illustration(id, t);
      const anchor = drawing.match(/translate\(([\d.-]+) ([\d.-]+)\)[^<>]*><portrait\/>/);
      assert(anchor, 'Missing portrait anchor '+id);
      x = Number(anchor[1]); y = Number(anchor[2]); frame = 0;
      width = 132; height = 176;
    } else {
      const p = pose(Math.floor(id / 9), id % 9, t);
      ({x,y,frame} = p);
      if (width) assert.equal(width,p.w,'The action changed its aspect ratio');
      width = p.w; height = width * 13 / 12;
    }
    assert(x>=0 && x+width<=192 && y>=0 && y+height<=208);
    samples.push([frame,Math.round(x*100),Math.round(y*100)]);
  }
  assert.equal(new Set(samples.map(p=>p[0])).size,original?1:4);
  return {name,duration,width,samples};
}

async function stage(dir) {
  await Promise.all([cels.prepareBrowser(),paintings.prepare()]);
  const dest = path.join(dir,'assets','pet');
  fs.mkdirSync(dest,{recursive:true});
  const actions = packs.flatMap(pack=>pack.actions);
  const urls = [...cels.assets(),...paintings.assets()];
  assert.equal(actions.length,54);
  assert.equal(petArt.actions.length,9);
  assert.equal(urls.length,63);
  const catalog = [
    ...actions.map((a,i)=>track(i,a,false)),
    ...petArt.actions.map((a,i)=>track(i,a,true))
  ];
  for (const [index,url] of urls.entries()) {
    const prefix='data:image/webp;base64,';
    assert(url.startsWith(prefix));
    fs.writeFileSync(path.join(dest,index+'.webp'),Buffer.from(url.slice(prefix.length),'base64'));
  }
  fs.writeFileSync(path.join(dest,'index.json'),JSON.stringify(catalog)+'\n');
}
module.exports = {stage};
