// Compile the small vocabulary used for light, hearts and motion effects.
// The actor itself is drawn from one of four independent painted cels.
function createSurface(doc,target){
 const c=target.getContext('2d',{alpha:true,willReadFrequently:target.classList.contains('screen')});
 if(!c||typeof Path2D==='undefined'||!c.roundRect)return null;
 const W=target.width,H=target.height;
 const cache=new Map(),gradients={};
 const defs=doc.querySelector('#qx-defs > defs, #pat > svg > defs');
 for(const node of defs.children){
   const stops=Array.from(node.querySelectorAll('stop'),s=>{
    const a=Math.round((s.getAttribute('stop-opacity')??1)*255);
    const hex=s.getAttribute('stop-color');
    return [Number(s.getAttribute('offset')||0),a===255?hex:hex+a.toString(16).padStart(2,'0')];
   });
   gradients[node.id]={radial:node.localName==='radialGradient',stops,
      xy:['x1','y1','x2','y2'].map(name=>Number(node.getAttribute(name)??(name==='x2'?1:0)))};
 }
 // The cuff in the pat gesture uses a small repeating hatch.
 const tile=doc.createElement('canvas');tile.width=18;tile.height=22;
 const hatch=tile.getContext('2d');
 hatch.strokeStyle='#8e67be36';hatch.lineWidth=3;hatch.stroke(new Path2D('M4-3L3 25M13 1l1 18'));
 const lines=c.createPattern(tile,'repeat');lines.setTransform(new DOMMatrix().rotate(33));
 function paint(col,box){
   if(!col||col==='none')return null;
   if(!col.startsWith('url('))return col;
   if(col==='url(#hatch)')return lines;
   const style=gradients[col.slice(5,-1)];
   const [x,y,w,h]=box,[x1,y1,x2,y2]=style.xy;
   const grad=style.radial?c.createRadialGradient(0,0,0,0,0,1):c.createLinearGradient(x+w*x1,y+h*y1,x+w*x2,y+h*y2);
   for(const [t,v] of style.stops)grad.addColorStop(t,v);
   return grad;
 }
 function stopsFor(d){
   // Coloured contours are authored in absolute coordinates. Extrema of
   // their handles form a stable bounding box even when the outline flexes.
   const all=d.match(/-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi).map(Number);
   let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
   for(let j=0;j<all.length-1;j+=2){x=Math.min(x,all[j]);X=Math.max(X,all[j]);y=Math.min(y,all[j+1]);Y=Math.max(Y,all[j+1])}
   return [x,y,X-x||1,Y-y||1];
 }
 const tagAttrs=/([\w-]+)="([^"]*)"/g;
 function compile(tag){
   const a={};
   for(const match of tag.matchAll(tagAttrs))a[match[1]]=match[2];
   if(tag.startsWith('<g')){
     const m=new DOMMatrix();
     if(a.transform)for(const [,key,params] of a.transform.matchAll(/(\w+)\(([^)]*)\)/g)){
       const [x,y,z]=params.trim().split(/[ ,]+/).map(Number);
       switch(key){
         case 'translate':m.translateSelf(x,y||0);break;
         case 'rotate':if(y||z)m.translateSelf(y,z);m.rotateSelf(x);if(y||z)m.translateSelf(-y,-z);break;
         case 'scale':m.scaleSelf(x,y??x);break;
         default:throw Error('Unknown transform');
       }
     }
     const opacity=Number(a.opacity??1);
     return ()=>{c.save();c.transform(m.a,m.b,m.c,m.d,m.e,m.f);if(opacity<1)c.globalAlpha*=opacity;};
   }
   let path=new Path2D(),box=[0,0,1,1];
   const radial=a.fill?.startsWith('url(')&&gradients[a.fill.slice(5,-1)]?.radial;
   if(tag.startsWith('<ellipse')){
     const x=Number(a.cx),y=Number(a.cy),rx=Number(a.rx),ry=Number(a.ry);
     box=[x-rx,y-ry,rx*2,ry*2];
     if(radial){
       const grad=paint(a.fill,box);
       path.ellipse(0,0,1,1,0,0,Math.PI*2);
       return ()=>{c.save();c.translate(x,y);c.scale(rx,ry);c.fillStyle=grad;c.fill(path);c.restore()};
     }
     path.ellipse(x,y,rx,ry,0,0,Math.PI*2);
   }else if(tag.startsWith('<rect')){
     box=[Number(a.x),Number(a.y),Number(a.width),Number(a.height)];path.roundRect(...box,Number(a.rx));
   }else if(tag.startsWith('<path')){
     path=new Path2D(a.d);
     if(a.fill?.startsWith('url(')||a.stroke?.startsWith('url('))box=stopsFor(a.d);
   }else throw Error('Unknown vector element');
   const fill=paint(a.fill,box),stroke=paint(a.stroke,box),width=Number(a['stroke-width']||0);
   const dash=a['stroke-dasharray']?.split(' ').map(Number);
   return rule=>{
     if(fill){c.fillStyle=fill;c.fill(path,rule)}
     if(stroke&&width>0){
       c.strokeStyle=stroke;c.lineWidth=width;
       if(dash)c.setLineDash(dash);
       c.stroke(path);
       if(dash)c.setLineDash([]);
     }
   };
 }
 function render(source,portrait=null){
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
   c.scale(W/1344,W/1344);c.translate(672,100);
   c.lineCap='round';c.lineJoin='round';
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   let depth=0,evenOddAt=-1;
   for(const tag of source.match(/<[^>]*>/g)){
     if(tag==='<portrait/>'){if(portrait)c.drawImage(portrait,0,0,132,176);continue}
     if(tag.startsWith('<cel ')){
       if(!portrait)throw Error('Missing action sheet');
       const i=Number(tag.match(/index="([0-3])"/)[1]);
       const w=portrait.naturalWidth/2,h=portrait.naturalHeight/2;
       c.drawImage(portrait,(i%2)*w,(i>>1)*h,w,h,0,0,192,208);continue;
     }
     if(tag==='</g>'){
       c.restore();if(depth===evenOddAt)evenOddAt=-1;
       depth--;continue;
     }
     if(tag.startsWith('<g')){
       depth++;if(tag.includes('fill-rule'))evenOddAt=depth;
     }
     if(!cache.has(tag))cache.set(tag,compile(tag));
     cache.get(tag)(evenOddAt>0?'evenodd':'nonzero');
   }
   if(depth!==0)throw Error('Unbalanced group');
   if(cache.size>3900)cache.clear();

 }
 return render;
}

// This page also runs offline and in the isolated desktop window. Keep the
// compressed URLs but avoid retaining 54 decoded full sheets on a tiny pet.
const portraitLoads=new Map();
function getPicture(key,url){
 let picture=portraitLoads.get(key);
 if(picture)portraitLoads.delete(key);
 else{
   picture=new Image();
   picture.src=url;
 }
 portraitLoads.set(key,picture);
 if(portraitLoads.size>7)portraitLoads.delete(portraitLoads.keys().next().value);
 return picture;
}
const getPortrait=row=>getPicture('art-'+row,portraitURLs[row]);
const getSheet=id=>getPicture('move-'+id,sheetURLs[id]);
function portraitRenderer(canvas,drawFrame){
 const {illustration}=loadModule('painted'),{rig}=loadModule('model');
 let waiting=null,latest=null;
 function cancel(){waiting=null;latest=null}
 function paint(picture,source,key){
   latest={source,key};
   if(picture.complete&&picture.naturalWidth){
     cancel();
     drawFrame(source,picture);
     canvas.dataset.figure=key;
     return;
   }
   if(waiting===picture)return;
   waiting=picture;
   picture.addEventListener('load',()=>{
     // A different action may already have been requested. Only draw the
     // latest time in the active action, even when motion is paused.
     if(waiting!==picture||!latest)return;
     const pending=latest;
     cancel();
     drawFrame(pending.source,picture);
     canvas.dataset.figure=pending.key;
     canvas.dispatchEvent(new Event('qunxing:art-ready'));
   },{once:true});
 }
 function draw(row,t){
   if(Number.isInteger(row)&&portraitURLs[row]&&Number.isFinite(t))
     paint(getPortrait(row),illustration(row,t),'art-'+row);
 }
 function drawMove(v){
   if(Number.isInteger(v.id)&&sheetURLs[v.id])
     paint(getSheet(v.id),rig(v),'move-'+v.id+'-'+v.frame);
 }
 return {draw,drawMove,cancel};
}
