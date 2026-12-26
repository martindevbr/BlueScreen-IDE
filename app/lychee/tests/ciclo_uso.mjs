// Instalar, atualizar, falhar de várias maneiras, voltar e desinstalar. Tudo de mentira: servidor em 127.0.0.1, registro
// e atalhos num canto à parte.   estacao node ciclo_uso.mjs <instalador.exe> <porta> <lychee.exe> <chave> <pacote bom.zip> <versão boa>
import { core } from './limpo.mjs'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { fresh, page, until, api as direct, check, sleep, failures, LABDIR, EXE, PORT } from './janela.mjs';
const [, , , , LY, KEY, GOOD, GOODV] = process.argv; const tools = fileURLToPath(new URL('../ferramentas/', import.meta.url));
const T = LABDIR + '\\ciclo'; fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T + '\\w', { recursive: true });
const dir = T + '\\Blue Screen ção'; const home = T + '\\casa'; const exe = dir + '\\BlueScreen.exe'; const dbg = 9390;
fs.mkdirSync(T + '\\temp');
// a cópia que desinstala fica em TEMP: nos testes, numa pasta que o próprio teste apaga
const env = { ...core(), TEMP: T + '\\temp', TMP: T + '\\temp', BLUESCREEN_INSTALAR_TESTE: T + '\\win', BLUESCREEN_HOME: home, BLUESCREEN_PORT: PORT, BLUESCREEN_JANELA: 'fora', BLUESCREEN_PROVA_MS: '30000', WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${dbg} --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows` };
const ly = (f, ...a) => execFileSync(LY, ['run', tools + f, ...a], { encoding: 'utf8' });
const reg = (...a) => spawnSync('reg', a, { encoding: 'latin1' }); const log = () => { try { return fs.readFileSync(home + '/bluescreen.log', 'utf8'); } catch { return ''; } };
const snap = () => { const out = {}; const go = (d, r) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === '.bs-update') continue; if (e.isDirectory()) go(d + '\\' + e.name, r + e.name + '/'); else out[r + e.name] = fs.statSync(d + '\\' + e.name).size; } }; go(dir, ''); return JSON.stringify(out); };
const setup = (...a) => spawnSync(EXE, ['--silencioso', ...a], { env, encoding: 'utf8' });
// ---------- quem publica, de mentira ----------
let now = null; const hits = [];
// `net`: como a rede se porta; 'cai' corta a cada 1,2 MB, 'surda' corta e não sabe continuar, 'para' fica muda uma vez
let net = '', cuts = 0; const ranges = [];
function serve(q, r, f) {
  const big = f.length > 1e6; let from = +(/bytes=(\d+)-/.exec(q.headers.range || '')?.[1] || 0); if (net === 'surda') from = 0; if (q.headers.range) ranges.push(q.headers.range);
  if (from) { r.statusCode = 206; r.setHeader('content-range', `bytes ${from}-${f.length - 1}/${f.length}`); } r.setHeader('content-length', f.length - from);
  if (!big || !net || (net !== 'cai' && cuts >= 2)) return r.end(f.subarray(from)); cuts++; r.write(f.subarray(from, from + 1200000)); if (net === 'para') cuts = 9; else setTimeout(() => r.destroy(), 150);
}
const srv = http.createServer((q, r) => { hits.push(q.url); if (q.url === '/latest') return now ? r.end(JSON.stringify(now.json)) : (r.statusCode = 404, r.end()); const f = now?.files[decodeURIComponent(q.url.slice(1))]; if (!f) { r.statusCode = 404; return r.end(); } serve(q, r, f); }).listen(4850, '127.0.0.1');
function publish(v, zip, o = {}) {
  const name = `BlueScreen-${v}-windows-x64.zip`, z = T + '\\w\\' + name; if (z !== zip) fs.copyFileSync(zip, z); ly('assinar.lych', 'pacote', z, o.signed || v, KEY);
  const files = { [name]: fs.readFileSync(z), [name + '.assinatura']: fs.readFileSync(z + '.assinatura') }; if (o.mangle) o.mangle(files, name);
  const assets = Object.keys(files).map(n => ({ name: n, size: o.size?.(n, files[n].length) ?? files[n].length, browser_download_url: `${o.base || 'http://127.0.0.1:4850/'}${n}` }));
  now = { files, json: { tag_name: 'v' + v, body: '- Mudança um (abc1234)\n- <b>dois</b>', published_at: '2026-12-24T00:00:00Z', assets } };
}
// outra versão feita a partir da boa: `change` mexe na pasta antes de compactar
const variant = (v, change) => { const d = T + '\\w\\v' + v; fs.cpSync(path.dirname(GOOD) + '\\BlueScreen', d, { recursive: true }); fs.writeFileSync(d + '\\versao.txt', v); change(d); const z = d + '.zip'; ly('compactar.lych', d, z); return z; };
const version = async () => (await (await api('config')).json()).version;
const waitV = (v, ms = 25000) => until(async () => await version() === v, ms);
const apply = async () => { const r = await api('update/apply', ''); if (r.status !== 200) return { error: (await r.json()).error }; let s; const ms = await until(async () => { s = await (await api('update/status')).json(); return !s.running; }, 120000); if (ms > 5000) console.log(`  (download lento: ${ms} ms)`); return s; };
const target = async () => { const o = { dbg, code: null, out: '' }; return await page(o, PORT); };
// o segredo de teste vale só para o primeiro início; o programa que volta de uma troca tem o dele, e quem pede é a página
const api = async (name, body, more) => {
  const r = await direct(name, body, more); if (r.status !== 401) return r;
  const p = await target(), x = await p.js(`fetch(${JSON.stringify('/api/' + name)}, ${JSON.stringify(body === undefined ? { headers: more } : { method: 'POST', body, headers: more })}).then(async r => ({ status: r.status, text: await r.text() }))`) || {}; p.close(); // {}: o programa saiu antes de responder
  return { status: x.status, text: async () => x.text, json: async () => JSON.parse(x.text || '{}') };
};
const running = () => execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process BlueScreen -ErrorAction SilentlyContinue | Where-Object Path -like '${T}*').Id -join ' '`], { encoding: 'utf8' }).trim().split(' ').filter(Boolean);
const { spawn } = await import('node:child_process'); process.on('exit', () => { for (const id of running()) try { execFileSync('taskkill', ['/PID', id, '/T', '/F'], { stdio: 'ignore' }); } catch { } }); const start = (...a) => spawn(exe, [...a, '--chave-de-teste=chave-de-teste-chave-de-teste-chave-de-teste'], { env, stdio: 'ignore', detached: true }).unref();
try {
  check('sem aceitar a licença não instala', setup('--pasta', dir).status === 2 && !fs.existsSync(dir));
  fs.mkdirSync(T + '\\cheia'); fs.writeFileSync(T + '\\cheia\\meu.txt', 'x'); check('não instala por cima de outra coisa', setup('--aceito-a-licenca', '--pasta', T + '\\cheia').status === 1 && fs.readdirSync(T + '\\cheia').length === 1);
  const cut = T + '\\w\\cortado.exe'; fs.writeFileSync(cut, fs.readFileSync(EXE).subarray(0, -70000)); check('instalador cortado se recusa', spawnSync(cut, ['--silencioso', '--aceito-a-licenca', '--pasta', dir], { env }).status === 1 && !fs.existsSync(dir));
  const bent = fs.readFileSync(EXE); bent[bent.length - 200000] ^= 1; fs.writeFileSync(cut, bent); check('instalador com um bit trocado se recusa', spawnSync(cut, ['--silencioso', '--aceito-a-licenca', '--pasta', dir], { env }).status === 1 && !fs.existsSync(dir));
  let t = Date.now(); const s = setup('--aceito-a-licenca', '--pasta', dir); check('instala', s.status === 0 && fs.existsSync(exe) && fs.existsSync(dir + '\\wwwroot\\index.html'), `${Date.now() - t} ms ${s.stderr}`);
  const acl = execFileSync('powershell', ['-NoProfile', '-Command', `foreach($f in '${dir}','${exe}','${dir}\\wwwroot\\index.html','${dir}\\atualizacao.json'){(Get-Acl -LiteralPath $f).Sddl}`], { encoding: 'utf8' }).trim().split(/\r?\n/); check('outra conta do PC não mexe no programa', acl.length === 4 && acl.every(a => !/;;;(AU|BU|WD)\)/.test(a)), acl[1]);
  check('atalhos', fs.existsSync(T + '\\win\\menu\\BlueScreen Lychee.lnk') && fs.existsSync(T + '\\win\\mesa\\BlueScreen Lychee.lnk'));
  const link = execFileSync('powershell', ['-NoProfile', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8;(New-Object -ComObject WScript.Shell).CreateShortcut('${T}\\win\\menu\\BlueScreen Lychee.lnk').TargetPath`], { encoding: 'utf8' }).trim(); check('o atalho abre este programa', link === exe, link);
  check('Aplicativos e "Abrir com"', reg('query', 'HKCU\\Software\\BlueScreenCiclo\\Uninstall\\BlueScreenLychee', '/v', 'UninstallString').status === 0 && reg('query', 'HKCU\\Software\\BlueScreenCiclo\\Classes\\.csv\\OpenWithProgids', '/v', 'BlueScreenLychee.Planilha').status === 0);
  check('o registro de verdade não foi tocado', reg('query', 'HKCU\\Software\\Classes\\BlueScreenLychee.Planilha').status !== 0 && reg('query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\BlueScreenLychee').status !== 0);
  fs.writeFileSync(dir + '\\plugins\\meu.txt', 'da pessoa'); const first = snap();
  start(); const V = '3.0.0-lychee.1'; check('o instalado abre', await waitV(V) >= 0); let p = await target(); await until(() => p.js(`typeof S==='object'&&S.started===true`));
  const busy = setup('--aceito-a-licenca', '--pasta', dir); check('aberto, o instalador não mexe', busy.status === 1 && /aberto/.test(busy.stderr), busy.stderr.trim());
  check('sem publicação', (await (await api('update/check?fresh=1')).json()).available === false);
  // ---------- pacotes que não podem entrar ----------
  for (const [what, v, o] of [
    ['sem assinatura', '3.0.1', { mangle: (f, n) => delete f[n + '.assinatura'] }], ['pacote trocado', '3.0.1', { mangle: (f, n) => { f[n] = Buffer.from(f[n]); f[n][5000] ^= 1; } }],
    ['assinatura de outra versão (pacote antigo como novo)', '3.0.9', { signed: '3.0.1' }], ['assinatura inventada', '3.0.1', { mangle: (f, n) => f[n + '.assinatura'] = Buffer.from('MEUCIQ' + 'A'.repeat(90)) }],
    ['maior que o anunciado', '3.0.1', { size: (n, l) => l - 10 }], ['endereço sem https', '3.0.1', { base: 'http://exemplo.invalid/' }], ['endereço de arquivo', '3.0.1', { base: 'file:///C:/' }], ['versão com caminho', '../../x', { signed: '1.0.0', mangle: () => { } }]]) {
    if (v.includes('/')) { publish('3.0.1', GOOD); now.json.tag_name = 'v../../x'; } else publish(v, GOOD, o); const r = await apply(); check('recusa: ' + what, !!r.error && !r.done && snap() === first, r.error);
  }
  // ---------- uma rede ruim: continua de onde parou ----------
  for (const [how, what] of [['cai', 'a rede cai a cada pedaço'], ['surda', 'cai, e quem publica não sabe continuar'], ['para', 'a rede fica muda']]) {
    publish('3.0.1', GOOD); net = how; cuts = 0; ranges.length = 0; const t1 = Date.now(); let lines = new Set(), told = false; await api('update/apply', '');
    let s; for (;;) { s = await (await api('update/status')).json(); lines.add(Math.round(s.progress * 100)); told ||= /Tentando continuar/.test(s.line); if (!s.running) break; await sleep(100); if (how === 'cai' && told && !p.seen) { p.seen = 1; } }
    check(what, s.done === true && told && ranges.length > 0, `${Date.now() - t1} ms, ${ranges.length} continuações, ${lines.size} avanços, ${s.error || ''}`); net = ''; fs.rmSync(dir + '\\.bs-update\\novo', { recursive: true, force: true }); fs.rmSync(dir + '\\.bs-update\\pronta.txt', { force: true });
  }
  publish('2.9.9', GOOD); check('versão mais velha não é oferecida', (await (await api('update/check?fresh=1')).json()).behind === 0 && /Nada para/.test((await apply()).error));
  check('reiniciar sem versão pronta', (await api('update/restart', '')).status === 409); check('só por POST', (await api('update/apply')).status === 405 && (await api('update/restart')).status === 405);
  check('a rota de dentro não é de fora', (await p.js(`fetch('/api/update/run',{method:'POST'}).then(r=>r.status)`)) === 403); check('nem outro site', (await direct('update/apply', '', { origin: 'http://evil.com', 'x-bluescreen-token': '' })).status === 403);
  // ---------- uma versão que não abre ----------
  const crash = T + '\\w\\cai.lych'; fs.writeFileSync(crash, 'fn main() { sleep(300)\n exit(3) }\n'); execFileSync(LY, ['build', crash, '-o', T + '\\w\\cai.exe']);
  publish('3.0.2', variant('3.0.2', d => fs.copyFileSync(T + '\\w\\cai.exe', d + '\\BlueScreen.exe'))); let r = await apply(); check('baixa e prepara', r.done === true && snap() === first, r.line);
  const say = `ipc.postMessage('{"type":"zoom","factor":1}')`; await p.js(say); await api('update/restart', ''); t = Date.now(); await sleep(1500);
  check('a versão que cai é desfeita, e a antiga volta sozinha', await waitV(V) >= 0 && snap() === first, `${Date.now() - t} ms`); check('com o motivo', /3\.0\.2 parou ao abrir \(código 3\)\. A versão 3\.0\.0-lychee\.1 voltou/.test(log()), log().split('\n').filter(l => /atualização/.test(l)).pop());
  check('não é oferecida de novo sozinha', (await (await api('update/check')).json()).behind === 0 && (await (await api('update/check?fresh=1')).json()).behind === 1);
  // ---------- uma versão com a tela quebrada ----------
  publish('3.0.3', variant('3.0.3', d => fs.writeFileSync(d + '\\wwwroot\\index.html', '<h1>vazia</h1>'))); r = await apply(); check('prepara a de tela quebrada', r.done === true, r.error || ''); await api('update/restart', ''); await sleep(6000); check('tela quebrada: volta', await waitV(V, 60000) >= 0 && snap() === first && /3\.0\.3 abriu, mas a tela dela não respondeu/.test(log()), log().split('\n').filter(l => /atualização/.test(l)).pop());
  // ---------- a boa ----------
  await until(async () => { p = await target(); return await p.js(`S.started===true`); }, 15000); // a janela ganha o foco antes de a página começar, e alguém pergunta pela atualização antes da sessão: é uma versão boa
  const early = `;(()=>{const f=window.fetch,seen=window.pedidos=[];f('/api/update/check');window.fetch=(u,o)=>{const p=String(u.url||u).split('?')[0];seen.push(p);return p==='/api/session'?new Promise(r=>setTimeout(r,1500)).then(()=>f(u,o)):f(u,o)};const t=setInterval(()=>dispatchEvent(new Event('focus')),40);setTimeout(()=>clearInterval(t),3000)})();`;
  publish(GOODV, variant(GOODV, d => fs.appendFileSync(d + '\\wwwroot\\door.js', early))); const c = await (await api('update/check?fresh=1')).json(); check('a página recebe o que mudou', c.behind === 1 && c.commits[0].subject === 'Mudança um' && c.commits[0].hash === 'abc1234', JSON.stringify(c.commits));
  await p.js(`BS.update.check(true,false)`); await sleep(900); await p.shot('atualizar-1'); r = await apply(); check('boa: pronta', r.done === true, JSON.stringify(r).slice(0, 500)); t = Date.now(); await api('update/restart', '');
  check('a versão nova abre', await waitV(GOODV) >= 0, `${Date.now() - t} ms`); check('e fica, depois de a página responder', await until(() => /abriu bem e fica/.test(log()), 20000) >= 0); { const q = await target(); check('o foco não faz a página perguntar antes da sessão', await until(() => q.js(`S.started===true`), 15000) >= 0 && await q.js(`(()=>{const at=n=>pedidos.findIndex(u=>u.endsWith(n)),s=at('/api/session'),c=at('/api/update/check');return s>=0&&(c<0||c>s)})()`), await q.js(`pedidos.slice(0,9).join()`)); q.close(); } check('o arquivo da pessoa ficou', fs.readFileSync(dir + '\\plugins\\meu.txt', 'utf8') === 'da pessoa');
  check('Aplicativos mostra a versão nova', reg('query', 'HKCU\\Software\\BlueScreenCiclo\\Uninstall\\BlueScreenLychee', '/v', 'DisplayVersion').stdout.includes(GOODV)); check('a anterior continua guardada', fs.existsSync(dir + '\\.bs-update\\antes\\BlueScreen.exe')); check('um processo só', running().length === 1, running().join());
  // ---------- desinstalar ----------
  await until(async () => { p = await target(); return await p.js(`S.started===true`); }, 15000); await api('quit', '', { 'x-bluescreen': 'takeover' }); await until(() => running().length === 0, 8000);
  spawnSync(exe, ['--desinstalar', '--silencioso'], { env }); check('desinstala, e só o que é dele', await until(() => !fs.existsSync(exe), 15000) >= 0 && await until(() => fs.readdirSync(dir).join() === 'plugins', 5000) >= 0 && fs.existsSync(dir + '\\plugins\\meu.txt') && !fs.existsSync(T + '\\win\\menu\\BlueScreen Lychee.lnk'), fs.existsSync(dir) ? fs.readdirSync(dir).join() : '');
  check('registro limpo', reg('query', 'HKCU\\Software\\BlueScreenCiclo\\Uninstall\\BlueScreenLychee').status !== 0 && reg('query', 'HKCU\\Software\\BlueScreenCiclo\\Classes\\BlueScreenLychee.Planilha').status !== 0); check('os dados da pessoa ficam', fs.existsSync(home + '\\window.json'));
} catch (e) { check('sem erro no teste', false, e.stack); }
for (const id of running()) try { execFileSync('taskkill', ['/PID', id, '/T', '/F'], { stdio: 'ignore' }); } catch { }
reg('delete', 'HKCU\\Software\\BlueScreenCiclo', '/f'); fs.writeFileSync(LABDIR + '\\ciclo.log', log()); console.log(failures() ? `${failures()} falhas` : 'tudo certo'); srv.close(); await fresh(home + '/WebView2'); process.exit(failures() ? 1 : 0);
