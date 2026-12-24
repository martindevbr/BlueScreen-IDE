// Compara a captura dos dois núcleos: node captura_medir.mjs <porta do Rust> <porta do Lychee> <pid do Rust> <pid do Lychee>
// As imagens ficam só na memória deste programa: são da tela de quem está no computador.
import { execFileSync } from 'node:child_process';
const KEY = process.env.BLUESCREEN_CHAVE || 'chave-de-teste-chave-de-teste-chave-de-teste', H = { headers: { 'x-bluescreen-token': KEY } };
const [, , p1, p2, i1, i2] = process.argv; const sleep = ms => new Promise(r => setTimeout(r, ms));
const cpu = pid => +execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).TotalProcessorTime.TotalMilliseconds.ToString([cultureinfo]::InvariantCulture)`], { encoding: 'utf8' });
const mem = pid => Math.round(+execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${pid}).PrivateMemorySize64`], { encoding: 'utf8' }) / 1048576);
async function watch(port, q, ms) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/api/capture/ws?${q}`, { headers: { origin: `http://127.0.0.1:${port}`, 'x-bluescreen-token': KEY } }); ws.binaryType = 'arraybuffer';
  const r = { texts: [], n: 0, bytes: 0, jpeg: true, first: 0 }; const t = Date.now();
  ws.onmessage = m => { if (typeof m.data === 'string') r.texts.push(m.data); else { r.first ||= Date.now() - t; r.n++; r.bytes += m.data.byteLength; const b = new Uint8Array(m.data); r.jpeg &&= b[0] === 0xff && b[1] === 0xd8; } };
  let end = false; ws.onclose = () => end = true; ws.onerror = () => end = true;
  await sleep(ms); if (!end) ws.close(); await sleep(200); r.ended = end; return r;
}
const src = async p => (await (await fetch(`http://127.0.0.1:${p}/api/capture/sources?thumbs=0`, H)).json());
const a = await src(p1), b = await src(p2); console.log('fontes iguais:', JSON.stringify(a) === JSON.stringify(b), a.screens.length, 'telas', a.windows.length, 'janelas');
if (JSON.stringify(a) !== JSON.stringify(b)) { for (const [x, y] of [[a, b], [b, a]]) console.log(x.windows.filter(w => !y.windows.some(v => JSON.stringify(v) === JSON.stringify(w))).map(w => w.app + ' ' + w.id), JSON.stringify(x.screens)); }
for (const [n, p] of [['Rust', p1], ['Lychee', p2]]) { const t = Date.now(); const j = await (await fetch(`http://127.0.0.1:${p}/api/capture/sources`, H)).json(); console.log(n, 'com miniaturas', Date.now() - t, 'ms;', [...j.screens, ...j.windows].filter(x => x.thumb).length, 'imagens'); }
const win = b.windows.find(w => !w.minimized);
for (const q of ['src=m0&fps=30&max=1920', 'src=m0&fps=60&max=1280', ...(win ? [`src=${win.id}&fps=30`] : []), 'src=audio']) for (const [n, p, i] of [['Rust', p1, i1], ['Lychee', p2, i2]]) {
  const c = cpu(i), t = Date.now(); const r = await watch(p, q, 4000); const used = cpu(i) - c;
  console.log(n.padEnd(7), q.padEnd(28), `${(r.n / 4).toFixed(1)}/s`, `${Math.round(r.bytes / Math.max(1, r.n) / 1024)} KB`, `processador ${Math.round(used / (Date.now() - t) * 100)}%`, `primeiro ${r.first} ms`, r.texts.join(' ').slice(0, 90), `memória ${mem(i)} MB`);
}
for (const q of ['src=w1', 'src=m99', 'src=', 'src=w' + '9'.repeat(30), 'src=m-1']) { const x = await watch(p1, q, 300), y = await watch(p2, q, 300); console.log(q.slice(0, 12), JSON.stringify(x.texts) === JSON.stringify(y.texts) ? 'igual' : JSON.stringify([x.texts, y.texts]), y.ended); }
