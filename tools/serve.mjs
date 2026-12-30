// Local preview: node tools/serve.mjs [folder] [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(process.argv[2] || '.'), port = +(process.argv[3] || 4173);
const TYPE = {html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',mjs:'text/javascript',json:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4',woff2:'font/woff2'};
http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(root)) return r.writeHead(403).end();
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) return r.writeHead(404).end('404');
  const n = fs.statSync(f).size, h = {'content-type': TYPE[path.extname(f).slice(1)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store'};
  const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
  if (m) { const a = m[1] ? +m[1] : n - +m[2], b = m[1] && m[2] ? +m[2] : n - 1; r.writeHead(206, {...h, 'content-range': `bytes ${a}-${b}/${n}`, 'content-length': b - a + 1}); return fs.createReadStream(f, {start: a, end: b}).pipe(r); }
  r.writeHead(200, {...h, 'content-length': n}); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  ${root}`));
