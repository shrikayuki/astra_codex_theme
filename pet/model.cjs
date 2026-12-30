'use strict';
const {defs:base}=require('./draw.cjs');
const {drawCaptain:rig,gradients}=require('./captain.cjs');
const viewBox='-672 -100 1344 1456';
const defs=base.replace('</defs>',gradients+'</defs>');
function svg(v,width=672,bg=''){
  const backdrop=bg?'<rect x="-672" y="-100" width="1344" height="1456" fill="'+bg+'"/>':'';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${width*13/12}" stroke-linecap="round" stroke-linejoin="round">${defs}${backdrop}${rig(v)}</svg>`;
}
module.exports={rig,svg,viewBox,defs};
