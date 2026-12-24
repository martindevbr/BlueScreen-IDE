// O que a janela tem de fazer, e o que não pode deixar uma página hostil fazer.
//   LAB=<pasta de trabalho> node janela_uso.mjs <bluescreen.exe> [porta]
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { clean, fresh, open, page, until, api, check, kill, sleep, failures, LABDIR, HOME, PORT, trust } from './janela.mjs';
const PY = fileURLToPath(new URL('./janela.py', import.meta.url));
const py = (pid, ...a) => execFileSync('python', [PY, String(pid), ...a.map(String)], { encoding: 'utf8' }).trim();
const windows = pid => py(pid, 'lista').split('\n').filter(Boolean).map(l => { const [h, c, v, x, y, w, hh, t] = l.trim().split('|'); return { h, c, v: v === '1', x: +x, y: +y, w: +w, hh: +hh, t }; });
const main = pid => windows(pid).find(w => w.c === 'BlueScreenLychee');
const started = p => until(() => p.js(`typeof S==='object'&&S.started===true`));
const program = { 'x-bluescreen': 'takeover' };
const P = LABDIR + '\\projeto'; fs.mkdirSync(P + '\\sub', { recursive: true });
fs.writeFileSync(P + '\\a.txt', 'um\n'); fs.writeFileSync(P + '\\sub\\b.txt', 'dois\n'); fs.writeFileSync(P + '\\t.csv', 'a,b\n1,2\n');
await fresh(HOME);
const all = [];
const start = (...a) => { const o = open(...a); all.push(o); return o; };

async function basics(o, p) {
  check('a página sabe que está na janela', await p.js(`BS_DESKTOP===true&&BS_DOC===false&&document.documentElement.classList.contains('desktop')`));
  check('config diz que há janela', (await (await api('config')).json()).desktop === true);
  // a página começa antes de a janela aparecer
  const seen = () => windows(o.p.pid).filter(w => w.v && w.c === 'BlueScreenLychee').length;
  check('uma janela só', await until(() => seen() === 1, 5000) >= 0, seen());
  // o navegador de dentro usa só a pasta da IDE e não entra em conta nenhuma
  const lines = execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -like '*--webview-exe-name=bluescreen.exe*' -and $_.CommandLine -notlike '*--type=*' } | ForEach-Object { "$($_.ParentProcessId)|$($_.CommandLine)" }`], { encoding: 'latin1' }).split('\n').filter(l => l.startsWith(o.p.pid + '|'));
  check('só a pasta de dados da IDE', lines.length === 1 && lines[0].replaceAll('/', '\\').toLowerCase().includes(`--user-data-dir="${path.resolve(HOME)}\\WebView2\\EBWebView"`.toLowerCase()), lines.map(l => /--user-data-dir="[^"]*"/.exec(l)?.[0]).join());
  await sleep(500); await p.shot('janela-boas-vindas');
  const second = start();
  check('o segundo início sai logo', await until(() => second.code === 0, 5000) >= 0, `${Date.now() - second.t0} ms`);
  await trust(PORT, P); await p.js(`openProject(${JSON.stringify(P)})`); await sleep(1500);
  py(o.p.pid, 'mover', main(o.p.pid).h, -19000, -19000, 1100, 700); await sleep(1300);
  const saved = JSON.parse(fs.readFileSync(HOME + '/window.json'));
  check('lugar guardado', saved.w === 1100 && saved.h === 700 && saved.x === -19000, JSON.stringify(saved));
  check('a página acompanha o tamanho', await p.js(`innerWidth===1100&&innerHeight===700`));
  await p.shot('janela-projeto');
  await p.js(`document.title='Título de teste'`);
  check('título', await until(() => main(o.p.pid).t === 'Título de teste', 2000) >= 0);
  await p.js(`ipc.postMessage('{"type":"zoom","factor":1.25}')`);
  check('tamanho da interface', await until(() => p.js(`devicePixelRatio===1.25`), 3000) >= 0);
  await p.js(`ipc.postMessage('{"type":"zoom","factor":1}')`);
}

async function hostile(o, p) {
  // um HTML do projeto que tenta encher a tela de abas
  await p.js(`(()=>{const f=document.createElement('iframe');f.sandbox='allow-scripts allow-popups';f.srcdoc="<script>for(let i=0;i<20;i++)window.open('https://exemplo.invalid/sozinho'+i)<\\/script>";document.body.appendChild(f)})()`); await sleep(600);
  await p.js(`void window.open('https://exemplo.invalid/clique')`, true);
  await p.js(`void(location.href='file:///C:/Windows/win.ini')`, true);
  await p.js(`void(location.href='https://exemplo.invalid/ir')`, true);
  await p.js(`void window.open('esquema-qualquer:/id x')`, true); await sleep(900);
  check('clique num link vai para o navegador', o.out.includes('abriria no navegador: https://exemplo.invalid/clique') && o.out.includes('https://exemplo.invalid/ir'));
  check('sem clique, nada abre', !o.out.includes('/sozinho'));
  check('file: e outros esquemas não abrem', !/abriria[^\n]*(file:|esquema)/.test(o.out));
  check('a página continua no lugar', (await p.js(`location.href`)).includes(PORT));
  check('iframe não comanda a janela', await p.js(`new Promise(r=>{const f=document.createElement('iframe');f.sandbox='allow-scripts';
    f.srcdoc="<script>try{chrome.webview.postMessage('{\\"type\\":\\"quit\\"}')}catch(e){};parent.postMessage([typeof ipc,typeof BS_DESKTOP].join(),'*')<\\/script>";
    addEventListener('message',e=>r(e.data==='undefined,undefined'),{once:true});document.body.appendChild(f)})`));
  await sleep(600); check('nem fecha a IDE', o.code === null);
  await p.js(`['','{','null','[]','{"type":5}','{"type":"zoom","factor":"x"}','{"type":"zoom","factor":1e999}','{"type":"resize","dir":"zz"}','{"type":"theme","caption":"#zz"}','{"type":"connect","url":"file:///c:/"}','x'.repeat(3000000)].forEach(m=>ipc.postMessage(m)),1`);
  await sleep(500); check('mensagens sem sentido não derrubam', o.code === null);
  for (const [m, a, b] of [[0x804d, 99, 12345], [0x8029, 1, 7], [0x804d, 3, 0], [0x113, 77, 0]]) py(o.p.pid, 'posta', main(o.p.pid).h, m, a, b);
  await sleep(300); check('mensagens de outro programa não derrubam', o.code === null);
}

async function files(o, p) {
  const to = LABDIR + '\\baixados'; fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to);
  await p.cmd('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: to });
  await p.js(`(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['conteúdo']));a.download='do blob.txt';a.click()})()`, true);
  check('baixar um arquivo feito pela página', await until(() => fs.existsSync(to + '\\do blob.txt'), 5000) >= 0);
  const drop = async f => { for (const type of ['dragEnter', 'dragOver', 'drop']) await p.cmd('Input.dispatchDragEvent', { type, x: 500, y: 350, data: { items: [], files: f, dragOperationsMask: 1 } }); await sleep(1500); };
  await drop([P + '\\sub\\b.txt']);
  const active = await p.js(`S.active&&String(S.active.path||S.active.key||'')`);
  check('soltar um arquivo do projeto abre ele', String(active).includes('b.txt'), active);
  const Q = LABDIR + "\\outro 'projeto' ção"; fs.mkdirSync(Q, { recursive: true }); fs.writeFileSync(Q + '\\c.txt', 'x');
  await drop([Q]); const now = await p.js(`S.project.path`);
  check('soltar uma pasta abre o projeto', String(now).replaceAll('/', '\\') === Q, now);
}

async function studio(o) {
  check('sem o cabeçalho ninguém manda sair', (await api('quit', '')).status === 403 && (await api('activate', '')).status === 403);
  check('Estúdio abre noutro processo', (await (await api('studio', { app: 'agenda' })).json()).ok === true);
  await sleep(3500); const studioPid = +execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${o.p.pid} AND Name='bluescreen.exe'").ProcessId`], { encoding: 'latin1' });
  check('o Estúdio é filho da IDE', studioPid > 0);
  const again = await (await api('studio', { app: 'sheets' })).json();
  check('o segundo pedido chama o mesmo', again.already === true && (await (await api('studio')).json()).focus >= 1);
  await sleep(2500); await api('studio?dirty=1'); await api('quit', '', program); await sleep(900);
  check('Estúdio com trabalho não salvo segura a saída', o.code === null);
  const open2 = () => execFileSync('tasklist', ['/FO', 'CSV', '/NH', '/FI', 'IMAGENAME eq bluescreen.exe'], { encoding: 'latin1' }).split('\n').some(l => l.includes(`"${studioPid}"`));
  await api('studio?dirty=0'); await api('studio', { close: true });
  check('Estúdio fecha a pedido', await until(() => !open2(), 9000) >= 0);
  await sleep(300); await api('quit', '', program);
  check('sair', await until(() => o.code === 0, 6000) >= 0, 'código ' + o.code);
  await until(() => fs.existsSync(HOME + '/WebView2/EBWebView/Default/Preferences'), 5000); const pref = JSON.parse(fs.readFileSync(HOME + '/WebView2/EBWebView/Default/Preferences', 'utf8'));
  check('sem conta nem sincronização', !(pref.account_info || []).length && !pref.google?.services?.account_id && !pref.google?.services?.username && !pref.edge?.sync?.account && !pref.sync?.has_setup_completed, JSON.stringify([pref.account_info, pref.signin]).slice(0, 200));
  check('nenhum erro na saída', !/runtime error|panic/.test(o.out)); fs.writeFileSync(LABDIR + '\\saida.log', o.out);
}

async function tray() {
  const t = start([], { BLUESCREEN_BANDEJA: '1' }); const p = await page(t, PORT); await started(p); await sleep(400);
  check('o tamanho volta no próximo início', await p.js(`innerWidth===1100||BS_WELCOME===true`), await p.js(`innerWidth+'x'+innerHeight+' '+BS_WELCOME`));
  py(t.p.pid, 'posta', main(t.p.pid).h, 0x10, 0, 0);
  check('fechar esconde na bandeja', await until(() => !main(t.p.pid).v, 3000) >= 0 && t.code === null);
  await api('activate', '', program); check('e volta quando chamada', await until(() => main(t.p.pid).v, 3000) >= 0);
  check('o "sai da porta" da versão em Rust é recusado', (await api('shutdown', '', program)).status === 409 && t.code === null);
  // outra pasta de dados na mesma porta: não é a mesma IDE, e nenhuma manda na outra
  const x = start([], {}, HOME + '-outra'); check('outra pasta: avisa e sai, sem tocar na primeira', await until(() => x.code === 1, 8000) >= 0 && t.code === null && x.out.includes('BLUESCREEN_PORT'), x.out.trim().split('\n').pop());
  await api('quit', '', program); check('sair pela página', await until(() => t.code === 0, 5000) >= 0);
  const bare = start(['--no-open']); await until(async () => (await api('config')).status === 200);
  const guest = start(); const gp = await page(guest, PORT); check('sem janela: o segundo início vira a janela dela', await started(gp) >= 0 && bare.code === null);
  py(guest.p.pid, 'posta', main(guest.p.pid).h, 0x10, 0, 0); check('fechar essa janela não encerra a IDE', await until(() => guest.code === 0, 4000) >= 0 && bare.code === null); kill(bare); await sleep(300);
}

async function others() {
  const stuck = start(); const sp = await page(stuck, PORT); await started(sp); sp.js(`for(;;){}`); await sleep(300); await api('quit', '', program);
  check('página travada não prende a pessoa na IDE', await until(() => stuck.code === 0, 12000) >= 0, 'código ' + stuck.code);
  const d = start([P + '\\t.csv']); const p = await page(d, 'doc=');
  check('documento numa janela própria', await until(() => p.js(`BS_DOC===true&&typeof S==='object'&&S.tabs.length===1`)) >= 0);
  await sleep(1200); await p.shot('janela-documento'); py(d.p.pid, 'posta', main(d.p.pid).h, 0x10, 0, 0);
  check('fechar o documento encerra', await until(() => d.code === 0, 5000) >= 0);
  fs.mkdirSync(LABDIR + '\\vazia', { recursive: true });
  const n = start([], { WEBVIEW2_BROWSER_EXECUTABLE_FOLDER: LABDIR + '\\vazia' });
  check('sem WebView2 abre no navegador', await until(() => n.out.includes('abriria no navegador: http://127.0.0.1:' + PORT), 8000) >= 0);
  check('e continua atendendo', (await (await api('config')).json()).desktop === false);
  await api('quit', '', program); check('e sai', await until(() => n.code === 0, 4000) >= 0);
}

try {
  const o = start(); const p = await page(o, PORT);
  check('a página abre inteira', await started(p) >= 0, `${Date.now() - o.t0} ms desde o início`);
  await basics(o, p); await hostile(o, p); await files(o, p);
  p.cmd('Page.crash'); await sleep(2500); const p2 = await page(o, PORT);
  check('a página volta depois de cair', await started(p2) >= 0 && o.code === null);
  await studio(o); await tray(); await others();
} catch (e) { check('sem erro no teste', false, e.stack); }
await clean(all, [HOME, HOME + '-outra']);
console.log(failures() ? `${failures()} falhas` : 'tudo certo'); await sleep(300); process.exit(failures() ? 1 : 0);
