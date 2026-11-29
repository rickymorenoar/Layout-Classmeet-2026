// Server kecil tanpa dependensi: menyimpan state dan menyiarkannya ke overlay (SSE).
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=3000,DIR=__dirname,FILE=path.join(DIR,'state.json');
let state={};try{state=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch(e){}
const clients=new Set();
const TYPES={'.html':'text/html; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
http.createServer((req,res)=>{
  const u=decodeURIComponent(req.url.split('?')[0]);
  if(u==='/state'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify(state))}
  if(u==='/state'&&req.method==='POST'){
    let b='';req.on('data',c=>{b+=c;if(b.length>8e6)req.destroy()});
    req.on('end',()=>{try{state=JSON.parse(b);fs.writeFile(FILE,b,()=>{});for(const c of clients)c.write('data: '+b+'\n\n');res.writeHead(204);res.end()}catch(e){res.writeHead(400);res.end()}});
    return;
  }
  if(u==='/stream'){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
    res.write('data: '+JSON.stringify(state)+'\n\n');clients.add(res);req.on('close',()=>clients.delete(res));return;
  }
  const f=path.join(DIR,u==='/'?'controller.html':u);
  if(!f.startsWith(DIR)){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end('Tidak ditemukan')}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(d)});
}).listen(PORT,'0.0.0.0',()=>console.log('Server jalan. Overlay: http://localhost:'+PORT+'/overlay.html  Kontrol: http://localhost:'+PORT+'/controller.html'));
setInterval(()=>{for(const c of clients)c.write(': ping\n\n')},15000);
