'use strict';
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');
const mime={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.zip':'application/zip','.json':'application/json; charset=utf-8'};
function serve(base=path.resolve(__dirname,'../dist/site')) {
  return http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
    let url;
    try{url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);res.end();return;}
    const name=url==='/'?'index.html':url.slice(1);
    if(!/^[A-Za-z0-9_.\/-]+$/.test(name)||name.includes('..')||name.startsWith('/')){res.writeHead(400);res.end();return;}
    const file=path.join(base,name);
    fs.stat(file,(err,info)=>{
      if(err||!info.isFile()){res.writeHead(404);res.end('Not found');return;}
      const ext=path.extname(name);
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Cache-Control','no-cache');
      if(['.zip','.tmTheme','.itermcolors'].includes(ext))res.setHeader('Content-Disposition','attachment; filename="'+path.basename(file)+'"');
      res.writeHead(200,{'Content-Type':mime[ext]||'application/octet-stream','Content-Length':info.size});
      if(req.method==='HEAD'){res.end();return;}
      fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    });
  });
}
if(require.main===module)serve().listen(3000,'0.0.0.0',()=>console.log('Qunxing ready on port 3000'));
module.exports={serve};
