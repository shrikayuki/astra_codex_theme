'use strict';
// The lettering is outlined. Builds do not depend on system CJK fonts.
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const art = name => path.join(__dirname, '../artwork', name);
async function stage(dir) {
  const base = art('launch.png');
  const {width, height} = await sharp(base).metadata();
  if (width !== 1672 || height !== 941) throw Error('Unexpected launch illustration dimensions');
  const marks = fs.readFileSync(art('launch-ui.svg'),'utf8');
  // Retain just the title in the smaller settings header, leaving room for
  // native controls below. The full artwork is only decoded during launch.
  const title = marks.slice(0, marks.indexOf('</defs>') + 7)
    + marks.slice(marks.indexOf('<g id="title"'), marks.indexOf('<g transform="translate(68 835)">'))
      .replace('translate(24 197)', 'translate(40 22) scale(.9)')
    + '</svg>';
  const frame = async svg => sharp(base).resize(1664,936)
    .composite([{input:Buffer.from(svg)}])
    .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer();
  const [large, small] = await Promise.all([frame(marks),frame(title)]);
  fs.writeFileSync(path.join(dir,'launch.jpg'), large);
  await sharp(small).resize(800,450).jpeg({quality:95,chromaSubsampling:'4:4:4'})
    .toFile(path.join(dir,'preview.jpg'));
}
module.exports = {stage};
