// Compile the small vocabulary used for light, hearts and motion effects.
// The actor itself is drawn from one of four independent painted cels.
function createSurface(target){
 const c=target.getContext('2d',{alpha:true,willReadFrequently:target.classList.contains('screen')});
 if(!c||typeof Path2D==='undefined'||!c.roundRect)return null;
 const W=target.width,H=target.height;
 const cache=new Map();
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
   let path;
   if(tag.startsWith('<ellipse')){
     path=new Path2D();
     path.ellipse(+a.cx,+a.cy,+a.rx,+a.ry,0,0,Math.PI*2);
   }else if(tag.startsWith('<rect')){
     path=new Path2D();
     path.roundRect(+a.x,+a.y,+a.width,+a.height,+a.rx);
   }else if(tag.startsWith('<path')){
     path=new Path2D(a.d);
   }else throw Error('Unknown vector element');
   const {fill,stroke}=a,width=Number(a['stroke-width']||0);
   return ()=>{
     if(fill&&fill!=='none'){c.fillStyle=fill;c.fill(path)}
     if(stroke&&stroke!=='none'&&width>0){
       c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path);
     }
   };
 }
 function render(source,portrait=null){
   c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
   c.scale(W/1344,W/1344);c.translate(672,100);
   c.lineCap='round';c.lineJoin='round';
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   let depth=0;
   for(const tag of source.match(/<[^>]*>/g)){
     if(tag==='<portrait/>'){if(portrait)c.drawImage(portrait,0,0,132,176);continue}
     if(tag.startsWith('<cel ')){
       if(!portrait)throw Error('Missing action sheet');
       const i=Number(tag.match(/index="([0-3])"/)[1]);
       const w=portrait.naturalWidth/2,h=portrait.naturalHeight/2;
       c.drawImage(portrait,(i%2)*w,(i>>1)*h,w,h,0,0,192,208);continue;
     }
     if(tag==='</g>'){c.restore();depth--;continue}
     if(tag.startsWith('<g'))depth++;
     if(!cache.has(tag))cache.set(tag,compile(tag));
     cache.get(tag)();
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
