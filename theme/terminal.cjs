'use strict';
const {colors} = require('./exports.cjs');
const ansi = {
  nebula:['#0d142a','#ff93ac','#6ce3c0','#f4d29e','#93baff','#c0a5ff','#77dfed','#dce5fd',
          '#808db3','#ffadc7','#9beed6','#ffe1b8','#aacdff','#dabdff','#a2f2f9','#f6f4ff'],
  aurora:['#0b1d26','#ff98a3','#8de5a9','#ffda98','#8fc8ff','#c5b4ff','#71eddb','#d2ebf6',
          '#759cac','#ffadb5','#bcfacd','#ffe2b1','#b6d9ff','#d8c7ff','#a1f4eb','#f4ffff'],
  rose:['#211225','#ff9fac','#9fedc8','#ffd090','#b4d2ff','#e8afff','#92e5ed','#f3daeb',
        '#ae92ac','#ffbacc','#bfefda','#ffe5b8','#c8e4ff','#ffcafb','#b6feff','#fff6fa'],
  lunar: ['#252541','#b12a52','#117150','#915626','#3354a1','#6948ab','#116c80','#e5e3f5',
          '#646786','#af2853','#126044','#814619','#314b9c','#794185','#136077','#ffffff']
};
const names = ['black','red','green','yellow','blue','purple','cyan','white',
  'brightBlack','brightRed','brightGreen','brightYellow','brightBlue','brightPurple','brightCyan','brightWhite'];
const select = {nebula:'#343356',aurora:'#164453',rose:'#633b59',lunar:'#d9cef8'};
function windows(t) {
  const terminal = Object.fromEntries(names.map((k, i)=>[k,ansi[t.id][i]]));
  return {name:'Qunxing '+t.id, background:t.surface, foreground:t.ink, cursorColor:t.accent,
    selectionBackground:select[t.id],...terminal};
}
function xml(v) {
  if (typeof v === 'string') return '<string>'+v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</string>';
  if (typeof v === 'number') return '<real>'+v+'</real>';
  if (Array.isArray(v)) return '<array>\n'+v.map(xml).join('\n')+'\n</array>';
  return '<dict>\n'+Object.entries(v).map(([k,val])=>'<key>'+k+'</key>'+xml(val)).join('\n')+'\n</dict>';
}
function plist(dict) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n'+
    '<plist version="1.0">\n'+xml(dict)+'\n</plist>\n';
}
function iterm(t) {
  function rgb(color) {
    return Object.fromEntries(['Red','Green','Blue'].map((k,i)=>
      [k+' Component', Number((parseInt(color.slice(2*i+1,2*i+3),16)/255).toFixed(7))]).concat([['Color Space','sRGB'],['Alpha Component',1]]));
  }
  return plist({
    'Background Color':rgb(t.surface),'Foreground Color':rgb(t.ink),'Bold Color':rgb(t.ink),
    'Cursor Color':rgb(t.accent),'Cursor Text Color':rgb(t.surface),'Selection Color':rgb(select[t.id]),
    'Selected Text Color':rgb(t.ink),
    ...Object.fromEntries(ansi[t.id].map((v,i)=>['Ansi '+i+' Color',rgb(v)]))
  });
}
function tmTheme(t) {
  const {diffAdded,diffRemoved,skill}=t.semanticColors;
  const rules = [
    ['Comments','comment, punctuation.definition.comment',t.muted,'italic'],
    ['Keywords','keyword, storage.type, storage.modifier, keyword.control',t.accent,''],
    ['Operators','keyword.operator, punctuation.accessor, meta.separator',t.muted,''],
    ['Strings','string, string.quoted, string.template, constant.other.symbol',t.secondary,''],
    ['Escapes','constant.character.escape, source.regexp, string.regexp',t.highlight,''],
    ['Literals','constant.numeric, constant.language, constant.character, constant.other',t.highlight,''],
    ['Functions','entity.name.function, support.function, variable.function, meta.function-call',skill,''],
    ['Types','entity.name.type, entity.name.class, entity.name.namespace, support.type, support.class',t.highlight,''],
    ['Parameter','variable.parameter, variable.language, variable.other.readwrite',t.ink,''],
    ['Markup tags','entity.name.tag, punctuation.definition.tag',t.accent,''],
    ['Attribute','entity.other.attribute-name, support.type.property-name, support.type.property-name.json',skill,''],
    ['Markdown titles','markup.heading, entity.name.section, markup.bold',t.accent,'bold'],
    ['Markup link','markup.underline.link, markup.inline.raw, markup.raw.inline',t.secondary,''],
    ['Patches','meta.diff.header, meta.diff.range, meta.diff.index, meta.diff.from-file, meta.diff.to-file',skill,'bold'],
    ['Added','markup.inserted, markup.inserted.diff',diffAdded,''],
    ['Removed','markup.deleted, markup.deleted.diff',diffRemoved,''],
    ['Changed','markup.changed, markup.changed.diff',t.highlight,''],
    ['Invalid','invalid, invalid.illegal, invalid.deprecated',diffRemoved,'underline']
  ];
  return plist({name:'Qunxing '+t.id,settings:[
    {settings:{background:t.surface,foreground:t.ink,caret:t.accent,selection:select[t.id],lineHighlight:t.panelAlt,invisibles:t.muted}},
    ...rules.map(([name,scope,foreground,fontStyle])=>({name,scope,settings:{foreground,fontStyle}}))
  ]});
}
function terminalFiles() {
  const out={};
  for(const t of colors) {
    const file='qunxing-'+t.id;
    out['themes/'+file+'.tmTheme']=tmTheme(t);
    out['Windows-Terminal/'+file+'.json']=JSON.stringify(windows(t),null,2)+'\n';
    out['iTerm2/'+file+'.itermcolors']=iterm(t);
  }
  return out;
}
module.exports={terminalFiles};
