// O api.github.com de mentira de chegada_releases.ps1: a última versão e os pacotes da pasta dada.
import https from 'node:https'; import fs from 'node:fs'; import path from 'node:path';
const w = process.argv[2];
https.createServer({ pfx: fs.readFileSync(w + '\\c.pfx'), passphrase: 'prova' }, (q, r) => {
  const file = q.url === '/repos/martindevbr/BlueScreen-IDE/releases/latest' ? 'ultima.json' : q.url.startsWith('/baixar/') ? path.basename(q.url) : '';
  if (!file || !fs.existsSync(w + '\\' + file)) { console.log('servidor: 404 ' + q.url); r.statusCode = 404; return r.end(); }
  const d = fs.readFileSync(w + '\\' + file); r.setHeader('content-length', d.length); r.end(d);
}).listen(443, '127.0.0.1');
