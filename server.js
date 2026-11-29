// Server kecil untuk overlay + bracket (Node.js, tanpa library tambahan).
// Jalankan lewat MULAI.bat, lalu buka:
//   Overlay kontrol : http://localhost:3000/controller.html
//   Overlay (OBS)   : http://localhost:3000/overlay.html
//   Bracket kontrol : http://localhost:3000/bracket-controller.html
//   Bracket (OBS)   : http://localhost:3000/bracket.html
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 3000;
const BASE = __dirname;
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.gif':'image/gif','.webp':'image/webp','.ico':'image/x-icon'};

function chan(file) {
  const c = {file: path.join(BASE, file), state: {}, clients: new Set()};
  try { c.state = JSON.parse(fs.readFileSync(c.file, 'utf8')); } catch (e) {}
  return c;
}
// '' = overlay (/state, /stream)   'bracket' = /bracket/state, /bracket/stream
const CH = {'': chan('state.json'), 'bracket': chan('bracket.json')};

function route(p) {
  for (const [name, pre] of [['bracket', '/bracket'], ['', '']]) {
    if (p === pre + '/state') return [CH[name], 'state'];
    if (p === pre + '/stream') return [CH[name], 'stream'];
  }
  return [null, null];
}
function push(c) {
  const data = JSON.stringify(c.state);
  for (const res of c.clients) res.write('data: ' + data + '\n\n');
  fs.writeFile(c.file, data, () => {});
}

http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  const cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Cache-Control': 'no-store'};
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const [c, act] = route(p);

  if (req.method === 'POST') {
    if (!c || act !== 'state') { res.writeHead(404, cors); return res.end(); }
    let body = '';
    req.on('data', d => { body += d; if (body.length > 20e6) req.destroy(); });
    req.on('end', () => {
      try {
        const s = JSON.parse(body || '{}');
        if (s && typeof s === 'object' && !Array.isArray(s)) { c.state = s; push(c); }
      } catch (e) {}
      res.writeHead(200, cors); res.end('ok');
    });
    return;
  }

  if (c && act === 'stream') {
    res.writeHead(200, {...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive'});
    res.write('data: ' + JSON.stringify(c.state) + '\n\n');
    c.clients.add(res);
    const ka = setInterval(() => res.write(': ka\n\n'), 15000);
    req.on('close', () => { clearInterval(ka); c.clients.delete(res); });
    return;
  }
  if (c && act === 'state') {
    res.writeHead(200, {...cors, 'Content-Type': 'application/json'});
    return res.end(JSON.stringify(c.state));
  }

  const fp = path.normalize(path.join(BASE, p === '/' ? 'controller.html' : p));
  if (!fp.startsWith(BASE)) { res.writeHead(403, cors); return res.end(); }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404, cors); return res.end('404'); }
    res.writeHead(200, {...cors, 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream'});
    res.end(data);
  });
}).listen(PORT, () => {
  console.log('Server jalan. Biarkan jendela ini tetap terbuka selama live.\n');
  console.log('  Overlay - kontrol : http://localhost:' + PORT + '/controller.html');
  console.log('  Overlay - OBS     : http://localhost:' + PORT + '/overlay.html');
  console.log('  Bracket - kontrol : http://localhost:' + PORT + '/bracket-controller.html');
  console.log('  Bracket - OBS     : http://localhost:' + PORT + '/bracket.html');
  console.log('\nCtrl+C untuk berhenti.');
}).on('error', e => {
  console.log(e.code === 'EADDRINUSE' ? 'Port ' + PORT + ' sudah dipakai (server lama masih jalan?). Tutup dulu jendela server yang lama.' : e.message);
  process.exit(1);
});