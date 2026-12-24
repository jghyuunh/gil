// Local preview with video seeking:  node tools/serve.mjs  ->  http://localhost:4173
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.cwd(), port = +process.argv[2] || 4173;
const types = {html:'text/html',css:'text/css',js:'text/javascript',json:'application/json',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',vtt:'text/vtt'};
http.createServer((q,r)=>{
  let p; try { p = path.join(root, decodeURIComponent(q.url.split('?')[0])); } catch { return r.writeHead(400).end(); } 
  if (p !== root && !p.startsWith(root + path.sep)) return r.writeHead(403).end();
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p,'index.html');
  if (!fs.existsSync(p)) return r.writeHead(404,{'content-type':'text/html'}).end(q.method==='HEAD'?'':fs.readFileSync(path.join(root,'404.html')));
  const size = fs.statSync(p).size, h = {'content-type':types[p.split('.').pop()]||'application/octet-stream','accept-ranges':'bytes','cache-control':'no-cache'};
  const m = /bytes=(\d*)-(\d*)/.exec(q.headers.range||'');
  let s=0,e=size-1,c=200; if (m){ s=+m[1]||0; e=m[2]?+m[2]:e; c=206; h['content-range']=`bytes ${s}-${e}/${size}`; }
  h['content-length']=e-s+1; r.writeHead(c,h); if(q.method==='HEAD') return r.end();
  fs.createReadStream(p,{start:s,end:e}).on('error',()=>r.end()).pipe(r);
}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port));
