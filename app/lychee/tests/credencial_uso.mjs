// Digitar uma credencial do Automator na janela do Windows, numa estação de janelas à parte (não toca na tela):
//   LAB=<pasta> python estacao.py node credencial_uso.mjs <bluescreen.exe> [porta]
import { core as bare } from './limpo.mjs'; import fs from 'node:fs'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const KEY = 'chave-de-teste-chave-de-teste-chave-de-teste';
const LAB = process.env.LAB.replaceAll('/', '\\'), [, , EXE, PORT = '4897'] = process.argv, HOME = LAB + '\\casa-credencial', here = f => fileURLToPath(new URL('./' + f, import.meta.url));
if (+PORT < 4860 || +PORT > 4899) { console.error('porta de testes: 4860 a 4899'); process.exit(2); }
fs.rmSync(HOME, { recursive: true, force: true }); fs.mkdirSync(HOME, { recursive: true });
const p = spawn(EXE, [LAB, '--no-open'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...bare(), BLUESCREEN_HOME: HOME, BLUESCREEN_AUTOMATION_FILE: HOME + '\\automation.json', BLUESCREEN_PORT: PORT, BLUESCREEN_JANELA: 'fora', BLUESCREEN_CHAVE: KEY } });
process.on('exit', () => { try { execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { } });
let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
const sleep = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const check = (w, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'FALHOU'} ${w}${x ? '  (' + x + ')' : ''}`); };
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await f()) return true; } catch { } await sleep(50); } return false; };
const api = (n, b) => fetch(`http://127.0.0.1:${PORT}/api/${n}`, { headers: { 'x-bluescreen-token': KEY }, ...(b ? { method: 'POST', body: JSON.stringify(b) } : {}) }).then(async r => ({ status: r.status, text: await r.text() }));
const run = (f, ...a) => execFileSync('python', [here(f), ...a.map(String)], { encoding: 'utf8' }).trim();
const box = () => { const l = run('janela.py', p.pid, 'lista').split('\n').find(x => x.includes('BlueScreenDialogo')); return l && l.split('|')[0]; };
const parts = h => run('janela.py', p.pid, 'filhos', h).split('\n').map(l => { const [id, c, t] = l.trim().split('|'); return { id, c, t }; });
const wait = async () => { let h; await until(() => (h = box())); await sleep(300); return h; };
const click = (h, n) => run('janela.py', p.pid, 'posta', parts(h).find(x => x.t === n).id, 0xF5, 0, 0);
const type = (e, t) => run('janela.py', p.pid, 'escrever', e.id, t);
const PASS = ['Zq7', 'segredo', 'Kx91mW', '#ção'].join('~'), file = () => fs.readFileSync(HOME + '\\automator-credentials.json', 'utf8'), one = () => JSON.parse(file()).creds.portal;
const enter = () => api('automator/creds', { action: 'enter', name: 'portal', label: 'Portal' });
try {
  check('abre', await until(async () => (await api('config')).status === 200), out);
  let r = enter(), h = await wait();
  check('a janela diz o que guarda', parts(h).some(x => x.t.includes('"portal" nas credenciais do Automator')));
  check('uma por vez', (await api('automator/creds', { action: 'enter', name: 'outra' })).status === 409);
  let e = parts(h).filter(x => x.c === 'Edit'); click(h, 'Guardar'); await sleep(300); check('sem senha não passa', box() === h);
  type(e[0], 'ana'); type(e[1], PASS); await sleep(300); click(h, 'Guardar'); r = await r;
  check('guardou', r.status === 200, r.text.slice(0, 120)); check('sem o valor na resposta e no arquivo', !r.text.includes('Zq7') && !file().includes('Zq7') && one().length === 23 && one().user === 'ana' && one().label === 'Portal', `${one().length}`);
  check('nem na memória do programa', run('memoria.py', p.pid, PASS) === '0 0', run('memoria.py', p.pid, PASS));
  const f = JSON.parse((await api('automator/flows', { name: 'Usa', nodes: [{ id: 't', type: 'trigger.manual', params: {}, position: [0, 0] }, { id: 'n', type: 'sec.token', params: { got: PASS, expected: '{{cred:portal}}' }, position: [1, 1] }], edges: [{ from: 't', from_port: 'out', to: 'n', to_port: 'in' }] })).text);
  await api('automator/run', { flow_id: f.id }); let last; await until(async () => (last = JSON.parse((await api(`automator/runs?flow=${f.id}&limit=1`)).text)[0]).status !== 'running');
  check('o fluxo lê o que foi digitado, com acentos', last.status === 'completed', JSON.stringify(last.error));
  const was = one().value; r = enter(); h = await wait(); e = parts(h).filter(x => x.c === 'Edit'); check('o usuário aparece, a senha não', e.map(x => x.t).join() === 'ana,');
  type(e[0], 'bia'); await sleep(200); click(h, 'Guardar'); r = await r; check('em branco mantém a senha', r.status === 200 && one().value === was && one().user === 'biaana');
  r = enter(); h = await wait(); click(h, 'Cancelar'); r = await r; check('cancelar não muda nada', r.status === 409 && one().user === 'biaana');
} catch (x) { check('chegou ao fim', false, x.stack); }
execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); console.log(`${bad} errados`); process.exit(bad ? 1 : 0);
