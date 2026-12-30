// Canvas playback compiles the rig's own tiny SVG vocabulary. Fixed curves
// and gradients are reused. Source vectors remain available for snapshots.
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
   let depth=0,evenOddAt=-1;
   for(const tag of source.match(/<[^>]*>/g)){
     if(tag==='<portrait/>'){if(portrait)c.drawImage(portrait,0,0,132,176);continue}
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

const portraitLoads=new Map();
function getPortrait(row){
 if(!portraitLoads.has(row)){
   const img=new Image();
   img.src=portraitURLs[row];
   portraitLoads.set(row,img);
 }
 return portraitLoads.get(row);
}
function portraitRenderer(canvas,drawFrame){
 const {illustration}=loadModule('painted');
 let ticket=0,lastImage;
 const cancel=()=>{ticket++;lastImage=null};
 function draw(row,t){
   if(!Number.isInteger(row)||!portraitURLs[row]||!Number.isFinite(t))return;
   const picture=getPortrait(row);
   if(picture.complete&&picture.naturalWidth){
      cancel();
      drawFrame(illustration(row,t),picture);
      return;
   }
   if(lastImage===picture)return;
   lastImage=picture;
   const seq=++ticket;
   picture.addEventListener('load',()=>{
     if(ticket!==seq)return;
     lastImage=null;
     drawFrame(illustration(row,t),picture);
     canvas.dispatchEvent(new Event('qunxing:art-ready'));
   },{once:true});
 }
 return {draw,cancel};
}
