// A janela de verdade, fora da tela, comandada pela porta de depuração do WebView2.
//   LAB=<pasta de trabalho> node janela.mjs <bluescreen.exe> [porta]
// Só encerra o que ele mesmo abriu, pelo número do processo.
import { core as bare } from './limpo.mjs'; import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const LAB = (process.env.LAB || '').replaceAll('\\', '/'); if (!LAB) { console.error('defina LAB'); process.exit(2); }
export const [,, EXE, PORT = '4830'] = process.argv;
if (+PORT < 4800 || +PORT > 4859) { console.error('porta de testes: 4800 a 4859'); process.exit(2); }
export const KEY=process.env.BLUESCREEN_CHAVE||'chave-de-teste-chave-de-teste-chave-de-teste';
// a página entra por um endereço de uso único; sem a rota, abre direto
export const enter=async(port,query='')=>{ const r=await fetch(`http://127.0.0.1:${port}/api/entrada`,{method:'POST',headers:{'x-bluescreen-token':KEY}}).then(r=>r.ok?r.json():{}).catch(()=>({})); return `http://127.0.0.1:${port}/${query}${r.entrar?(query?'&':'?')+'entrar='+r.entrar:''}`; };
export const trust=(port,dir)=>fetch(`http://127.0.0.1:${port}/api/trust?project=${encodeURIComponent(dir)}`,{method:'POST',headers:{'x-bluescreen-token':KEY},body:'{"trust":true}'}).then(r=>r.status).catch(()=>0);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const HOME = `${LAB}/casa-${PORT}`;
fs.mkdirSync(LAB + '/prints', { recursive: true });
let dbg = 9400 + process.pid % 400;
export function open(args = [], env = {}, home = HOME) {
  dbg += 1;
  const p = spawn(EXE, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...bare(), BLUESCREEN_HOME: home.replaceAll('/', '\\'), BLUESCREEN_PORT: PORT, BLUESCREEN_CHAVE: KEY, BLUESCREEN_JANELA: 'fora', BLUESCREEN_SEM_LIXEIRA: LAB.replaceAll('/', '\\'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${dbg} --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows`, ...env } });
  const o = { p, dbg, out: '', code: null, t0: Date.now() };
  opened.push(o); p.stdout.on('data', d => o.out += d); p.stderr.on('data', d => o.out += d); p.on('exit', c => o.code = c);
  return o;
}
export async function page(o, match = '') {
  for (let i = 0; i < 100; i++) {
    try {
      const t = (await (await fetch(`http://127.0.0.1:${o.dbg}/json`)).json()).find(x => x.type === 'page' && x.url.includes(match));
      if (t) return await connect(t.webSocketDebuggerUrl);
    } catch { }
    if (o.code !== null) throw new Error('o programa saiu: ' + o.out);
    await sleep(50);
  }
  throw new Error('sem página: ' + o.out);
}
async function connect(url) {
  const ws = new WebSocket(url); await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
  let id = 0; const wait = new Map(); const errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
  const cmd = (method, params = {}) => Promise.race([new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }), sleep(15000).then(() => ({ error: 'tempo' }))]);
  const js = async (x, gesture = false) => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: gesture }); return r.result?.exceptionDetails ? 'ERRO ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) : r.result?.result?.value; };
  const shot = async n => { const r = await cmd('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(`${LAB}/prints/${n}.png`, Buffer.from(r.result.data, 'base64')); };
  await cmd('Runtime.enable'); await cmd('Page.enable');
  return { cmd, js, shot, errs, close: () => ws.close() };
}
export async function until(f, ms = 10000) { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return Date.now() - t; } catch { } await sleep(40); } return -1; }
// uma segunda tentativa: a conexão guardada pode ser a de um programa que já saiu
export async function api(name, body, more = {}) {
  const headers = { 'x-bluescreen-token': KEY, ...more };
  const go = () => fetch(`http://127.0.0.1:${PORT}/api/${name}`, body === undefined ? { headers } : { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers });
  try { return await go(); } catch { return await go(); }
}
let bad = 0;
export function check(what, ok, extra = '') { if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'FALHOU'} ${what}${extra !== '' ? '  (' + extra + ')' : ''}`); }
export const failures = () => bad;
// o que este teste abriu fecha com ele, também quando ele falha
const opened = []; process.on('exit', () => opened.forEach(o => kill(o)));
export const kill = o => { if (o.code === null) try { execFileSync('taskkill', ['/PID', String(o.p.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { } };
// apaga a pasta de dados de antes; o navegador da janela anterior pode ainda estar saindo
export async function fresh(dir) { for (let i = 0; ; i++) try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch (e) { if (i > 50) throw e; await sleep(500); } }
// no fim de um teste: encerra o que ele abriu e apaga as pastas do navegador
// o navegador da janela às vezes fica depois de o programa sair; só o que usa a pasta do teste é encerrado, e é dito
export const browsers = home => { const at = path.resolve(home).toLowerCase() + '\\webview2'; try { return JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', "ConvertTo-Json @(Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | select ProcessId,CommandLine)"], { encoding: 'utf8', maxBuffer: 1e8 })).filter(p => (p.CommandLine || '').includes('--embedded-browser-webview=1') && p.CommandLine.toLowerCase().includes(at)).map(p => p.ProcessId); } catch { return []; } };
export async function clean(list, homes = [HOME]) { for (const o of list) kill(o); await sleep(400); for (const h of homes) { for (let i = 0; i < 8 && browsers(h).length; i++) await sleep(500); for (const id of browsers(h)) { console.log(`o navegador ${id} ficou depois da saída`); try { execFileSync('taskkill', ['/PID', String(id), '/T', '/F'], { stdio: 'ignore' }); } catch { } } await fresh(h + '/WebView2'); } }
export const LABDIR = path.resolve(LAB);
