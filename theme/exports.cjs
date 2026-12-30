'use strict';
const colors = require('./colors.json');

const fonts = {
  Windows: { ui:'Segoe UI', code:'Cascadia Mono' },
  macOS: { ui:'SF Pro Text', code:'SF Mono' }
};
function native(t, platform) {
  const {codeThemeId, variant, accent, contrast, ink, semanticColors, surface} = t;
  if (!fonts[platform]) throw Error('Unknown platform');
  return 'codex-theme-v1:' + JSON.stringify({
    codeThemeId,
    theme:{accent, contrast, fonts:fonts[platform], ink, opaqueWindows:true, semanticColors, surface},
    variant
  });
}
const nativeCodes = Object.fromEntries(Object.keys(fonts).map(os=>
  [os,Object.fromEntries(colors.map(t=>[t.id,native(t,os)]))]));
const dark = colors[0];
const skinColors = {
  background: dark.surface, panel: dark.panel, panelAlt:dark.panelAlt,
  accent:dark.accent, accentAlt:dark.accentAlt, secondary:dark.secondary,
  highlight:dark.highlight, text:dark.ink, muted:dark.muted, line:dark.line
};
const shared = {
  schemaVersion:1, name:'群星', brandSubtitle:'QUNXING',
  tagline:'欢迎回来，指挥官。今天的额度，也要全部用完哦 ♥',
  statusText:'QUNXING ONLINE', quote:'AMONG THE STARS', colors:skinColors
};
const switcher = {
  ...shared, id:'qunxing', hero:'hero.png', background:'ambient-background.png',
  portrait:'portrait-card.png', preview:'preview.webp', order:1000,
  presentation:{profile:'immersive', tone:'dark', copyAlign:'left', copyWidth:43,
    heroPosition:'72% 36%', pagePosition:'70% center', previewPosition:'72% 36%'}
};
const dream = {
  ...shared, id:'preset-qunxing', image:'background.jpg', projectPrefix:'项目 · ',
  projectLabel:'✧ 选择项目', promoTitle:'探索 Codex', promoSub:'使用指南',
  promoUrl:'https://developers.openai.com/codex/app/'
};
const {tracks,packs}=require('../pet/catalog.cjs');
module.exports = {colors, nativeCodes, switcher, dream, tracks, packs};
