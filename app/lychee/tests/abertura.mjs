// Quanto a IDE leva para abrir: do endereço no navegador até a primeira letra digitada aparecer no arquivo.
//   LAB=<pasta de trabalho> node abertura.mjs <porta 4800-4897> <rodadas> <nome>=<programa> [<nome>=<programa>...]
// Com vários programas, eles se alternam a cada rodada: um momento ruim da máquina pesa para todos.
// Cada rodada sobe o programa duas vezes. Fria: navegador novo, sem nada guardado. Quente: o mesmo navegador, depois de
// já ter aberto a página, numa aba nova. É sempre um navegador só, escondido e privado, e tudo fecha no fim.
import { core as bare } from './limpo.mjs'; import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const [,, PORT, ROUNDS, ...LIST] = process.argv, WHO = LIST.map(x => ({ name: x.split('=')[0], exe: x.split('=').slice(1).join('='), cold: [], warm: [] })), LAB = path.resolve(process.env.LAB || '.');
if (+PORT < 4800 || +PORT > 4897 || !WHO.length) { console.error('uso: LAB=<pasta> node abertura.mjs <porta 4800-4897> <rodadas> <nome>=<programa>...'); process.exit(2); }
const KEY = 'chave-de-teste-chave-de-teste-chave-de-teste', BASE = `http://127.0.0.1:${PORT}`, ROOT = `${LAB}\\projetos`, PROJ = `${ROOT}\\abertura`;
const sleep = ms => new Promise(r => setTimeout(r, ms)), kids = new Set();
const kill = p => { if (!kids.delete(p)) return; try { execFileSync('taskkill', ['/PID', '' + p.pid, '/T', '/F'], { stdio: 'ignore' }); } catch { } };
process.on('exit', () => [...kids].forEach(kill)); setTimeout(() => { console.error('passou do tempo'); process.exit(3); }, 60000 * (2 + ROUNDS * WHO.length)).unref();
for (const w of WHO) { w.home = `${LAB}\\home-abertura-${w.name}`; fs.rmSync(w.home, { recursive: true, force: true }); fs.mkdirSync(w.home, { recursive: true }); }
if (!fs.existsSync(PROJ)) { fs.mkdirSync(PROJ + '\\src', { recursive: true }); for (let i = 0; i < 60; i++) fs.writeFileSync(`${PROJ}\\src\\parte${i}.js`, `// parte ${i}\nexport function parte${i}(a, b) {\n  return a + b * ${i};\n}\n`.repeat(8)); }

const HEAD = { 'x-bluescreen-token': KEY };
async function core({ exe: EXE, home: HOME }) {
  const t0 = performance.now(), py = /\.py$/.test(EXE);
  const p = spawn(py ? 'python' : EXE, [...(py ? [EXE, PORT, HOME] : []), ROOT, '--no-open', '--web', '--chave-de-teste=' + KEY], { stdio: 'ignore', env: { ...bare(), BLUESCREEN_HOME: HOME, BLUESCREEN_PORT: PORT, BLUESCREEN_LAN_PORT: '' + (+PORT + 1), BLUESCREEN_LAN_HOST: '127.0.0.1', BLUESCREEN_BEACON_PORT: '4829', BLUESCREEN_JANELA: 'fora', BLUESCREEN_SEM_LIXEIRA: LAB, BLUESCREEN_PLUGIN_REPO: LAB + '\\loja' } });
  kids.add(p);
  for (;;) { try { const r = await fetch(BASE + '/api/session', { headers: HEAD }); await r.text(); break; } catch { if (performance.now() - t0 > 20000) throw new Error('o núcleo não abriu'); await sleep(5); } }
  p.took = performance.now() - t0;
  await fetch(`${BASE}/api/trust?project=${encodeURIComponent(PROJ)}`, { method: 'POST', headers: HEAD, body: '{"trust":true}' }).then(r => r.text()).catch(() => 0);
  return p;
}
const inside = `(${String(async (proj) => {
  const at = {}, now = () => performance.now(), tick = () => new Promise(r => setTimeout(r, 4));
  while (typeof S === 'undefined' || !S.started) await tick(); at.inicio = now();
  while (!S.project || document.querySelector('#splash:not(.out)')) await tick(); at.projeto = now();
  await openFile('src/parte7.js');
  while (typeof editor === 'undefined' || !editor || !editor.getModel() || !editor.getDomNode().offsetHeight) await tick(); at.arquivo = now();
  editor.setPosition({ lineNumber: 1, column: 1 }); editor.focus();
  window.__typed = new Promise(r => editor.getModel().onDidChangeContent(() => requestAnimationFrame(() => r(now()))));
  return at;
})})(${JSON.stringify(PROJ)})`;
// bs.espelho: sem ele, um navegador novo traz do núcleo o que a página lembrava e abre de novo; não é isso que se mede
const seed = `try { if (!localStorage.getItem('bs.project')) { localStorage.setItem('bs.project', ${JSON.stringify(JSON.stringify(PROJ))}); localStorage.setItem('bs.espelho', '1'); localStorage.setItem('bs.recents', ${JSON.stringify(JSON.stringify([PROJ]))}); } } catch {}`;

async function browser() {
  const dir = `${LAB}\\edge-abertura-${process.pid}`; for (let i = 0; i < 20; i++) try { fs.rmSync(dir, { recursive: true, force: true }); break; } catch { await sleep(200); }
  const port = 9300 + process.pid % 500;
  const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1280,800', '--no-first-run', '--inprivate', '--disable-sync', '--disable-features=msImplicitSignin', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
  kids.add(p); p.dir = dir;
  for (let i = 0; i < 100; i++) { try { p.info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); if ((await (await fetch(`http://127.0.0.1:${port}/json`)).json()).some(x => x.type === 'page')) break; } catch { } await sleep(100); }
  p.port = port; await sleep(1500); return p; // o navegador também acaba de abrir
}
async function tab(b) {
  const old = (await (await fetch(`http://127.0.0.1:${b.port}/json`)).json()).filter(x => x.type === 'page');
  const t = await (await fetch(`http://127.0.0.1:${b.port}/json/new?about:blank`, { method: 'PUT' })).json();
  for (const x of old) await fetch(`http://127.0.0.1:${b.port}/json/close/${x.id}`).then(r => r.text());
  await sleep(400);
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map(), reqs = new Map();
  ws.onmessage = m => {
    const d = JSON.parse(m.data), q = d.params; if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); return; }
    if (d.method === 'Network.requestWillBeSent' && q.request.url.startsWith(BASE)) reqs.set(q.requestId, { url: q.request.url.slice(BASE.length), bytes: 0, asked: true, from: q.timestamp, to: q.timestamp });
    const r = q && reqs.get(q.requestId); if (!r) return;
    if (d.method === 'Network.requestServedFromCache') r.asked = false;
    if (d.method === 'Network.responseReceived') { r.status = q.response.status; if (q.response.fromDiskCache || q.response.fromPrefetchCache) r.asked = false; }
    if (d.method === 'Network.loadingFinished') { r.bytes = q.encodedDataLength; r.to = q.timestamp; }
  };
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const js = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (!r.result) return undefined; if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'erro na página'); return r.result.result.value; };
  return { cmd, js, reqs, close: () => ws.close() };
}
const ps = x => execFileSync('powershell', ['-NoProfile', '-Command', x], { encoding: 'utf8' });
function memory(c, b) {
  const all = JSON.parse(ps(`Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'bluescreen.exe','msedge.exe','python.exe' } | Select-Object ProcessId,ParentProcessId,Name,PrivatePageCount,CommandLine | ConvertTo-Json -Compress`));
  const under = (p, root) => { for (let i = 0; p && i < 9; i++) { if (p.ProcessId === root) return true; p = all.find(x => x.ProcessId === p.ParentProcessId); } return false; };
  const sum = l => l.reduce((n, p) => n + p.PrivatePageCount, 0) / 1048576;
  return { nucleo: sum(all.filter(p => p.Name.toLowerCase() === 'bluescreen.exe' && under(p, c.pid))), pagina: sum(all.filter(p => p.Name === 'msedge.exe' && under(p, b.pid) && /--type=renderer/.test(p.CommandLine || ''))), navegador: sum(all.filter(p => p.Name === 'msedge.exe' && under(p, b.pid))) };
}
async function one(b, c, rest) {
  const t = await tab(b);
  for (const m of ['Page.enable', 'Runtime.enable', 'Network.enable']) await t.cmd(m);
  await t.cmd('Network.setBlockedURLs', { urls: ['*/api/plugins/remote*', '*/api/update/check*'] }); // nada sai para a internet
  await t.cmd('Page.addScriptToEvaluateOnNewDocument', { source: seed });
  const e = await fetch(BASE + '/api/entrada', { method: 'POST', headers: HEAD }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  await t.cmd('Page.navigate', { url: `${BASE}/${e.entrar ? '?entrar=' + e.entrar : ''}` });
  while (await t.js(`location.origin`) !== BASE) await sleep(5);
  const at = await t.js(inside); await t.cmd('Input.insertText', { text: 'z' }); at.digitou = await t.js(`__typed`);
  if (await t.js(`editor.getModel().getLineContent(1)[0]`) !== 'z') throw new Error('a letra não chegou ao editor');
  const count = () => { const l = [...t.reqs.values()].filter(r => r.asked && !/\/ws|\/api\/watch\?/.test(r.url)); return { pedidos: l.length, kb: l.reduce((n, r) => n + r.bytes, 0) / 1024 }; };
  const soon = count(); await sleep(rest ? 8000 : 2500); const all = count();
  const mem = rest ? memory(c, b) : {};
  if (process.env.LISTA && !globalThis.listed?.[rest]) { (globalThis.listed ||= {})[rest] = 1; const t0 = Math.min(...[...t.reqs.values()].map(r => r.from)); for (const r of t.reqs.values()) console.log(`   ${rest ? 'quente' : 'fria  '} ${String(Math.round((r.from - t0) * 1000)).padStart(5)} +${String(Math.round((r.to - r.from) * 1000)).padEnd(4)} ${r.asked ? 'pediu' : 'tinha'} ${r.status} ${Math.round(r.bytes / 1024)} KB ${r.url.slice(0, 110)}`); }
  await t.js(`S.tabs.forEach(t => { t.dirty = false; })`); t.close();
  return { nucleoAbre: c.took, ...at, total: c.took + at.digitou, pedidos: soon.pedidos, kb: soon.kb, pedidosFim: all.pedidos, kbFim: all.kb, ...mem };
}
for (let i = 0; i < +ROUNDS; i++) for (const w of WHO) {
  const b = await browser();
  let c = await core(w); w.cold.push(await one(b, c, false)); kill(c);
  c = await core(w); await one(b, c, false); kill(c); // o navegador só guarda o código já compilado na segunda vez
  c = await core(w); w.warm.push(await one(b, c, true)); kill(c); kill(b);
  for (let k = 0; k < 20; k++) try { fs.rmSync(b.dir, { recursive: true, force: true }); break; } catch { await sleep(200); }
  console.error(`${w.name} rodada ${i + 1}: fria ${Math.round(w.cold.at(-1).total)} ms, quente ${Math.round(w.warm.at(-1).total)} ms`);
}
const med = l => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
for (const w of WHO) for (const [n, l] of [['fria', w.cold], ['quente', w.warm]]) console.log(w.name, n, Object.keys(l[0]).map(k => `${k} ${Math.round(med(l.map(x => x[k])))}${k === 'total' || k === 'digitou' ? ` (${Math.round(Math.min(...l.map(x => x[k])))}-${Math.round(Math.max(...l.map(x => x[k])))})` : ''}`).join(' · '));
process.exit(0);
