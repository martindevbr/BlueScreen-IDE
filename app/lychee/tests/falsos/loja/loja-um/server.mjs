import http from 'node:http';
const s = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end('{"loja":true}'); });
s.listen(0, '127.0.0.1', () => console.log('BLUESCREEN-READY ' + JSON.stringify({ port: s.address().port, routes: ['loja/um'] })));
