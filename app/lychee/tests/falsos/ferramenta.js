// Um servidor de linguagem (pela entrada e saída) ou depurador (por TCP, com a porta como argumento) de mentira, para
// os testes: responde o eco do que recebe e faz o que o método pede.
const net = require('net');
const { spawn } = require('child_process');
function talk(input, output) {
  let buf = Buffer.alloc(0);
  const say = (o) => { const b = Buffer.from(JSON.stringify(o)); output.write(`Content-Length: ${b.length}\r\n\r\n`); output.write(b); };
  input.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      const h = buf.indexOf('\r\n\r\n'); if (h < 0) return;
      const n = +/content-length: *(\d+)/i.exec(buf.slice(0, h).toString())[1];
      if (buf.length < h + 4 + n) return;
      const m = JSON.parse(buf.slice(h + 4, h + 4 + n)); buf = buf.slice(h + 4 + n);
      if (m.method === 'grande') say({ id: m.id, result: 'ç'.repeat(m.params) });
      else if (m.method === 'muitas') for (let i = 0; i < m.params; i++) say({ i });
      else if (m.method === 'neto') { const c = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' }); say({ id: m.id, result: c.pid }); }
      else if (m.method === 'erro') { process.stderr.write('aviso da ferramenta: ação\n'); say({ id: m.id, result: null }); }
      else if (m.method === 'lixo') { output.write('X-Outro: 1\r\ncontent-length: 7\r\n\r\n{"a":1}'); }
      else if (m.method === 'sair') process.exit(m.params);
      else say({ id: m.id, result: m.params, len: n });
    }
  });
  input.on('end', () => process.exit(0));
}
if (process.argv[2]) net.createServer((s) => talk(s, s)).listen(+process.argv[2], '127.0.0.1');
else talk(process.stdin, process.stdout);
