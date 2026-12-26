import http from 'node:http';
let abertas = 0;
const s = http.createServer((q, r) => {
  if (q.headers['x-bluescreen-token'] !== process.env.BLUESCREEN_TOKEN) { r.writeHead(403); return r.end(); }
  if (q.url.startsWith('/api/corrente/abertas')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ abertas })); }
  if (q.url.startsWith('/api/corrente/finita')) { r.writeHead(200, { 'content-type': 'text/plain' }); let n = 0; const t = setInterval(() => { r.write('parte ' + n + '\n'); if (++n === 3) { clearInterval(t); r.end(); } }, 50); return; }
  r.writeHead(200, { 'content-type': 'text/event-stream' }); abertas++;
  // ?mudo: fala uma vez e se cala
  let n = 0; const say = () => r.write(`data: ação ${n++}\n\n`), t = setInterval(say, q.url.includes('mudo') ? 1e8 : 100); say();
  q.on('close', () => { abertas--; clearInterval(t); });
});
s.listen(0, '127.0.0.1', () => console.log('BLUESCREEN-READY ' + JSON.stringify({ port: s.address().port, routes: ['corrente/eventos', 'corrente/finita', 'corrente/abertas'] })));
