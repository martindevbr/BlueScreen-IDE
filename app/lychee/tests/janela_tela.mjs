// Maximizar, tela cheia, minimizar, voltar de uma tela que sumiu, e lixo vindo da página. Janela visível: rode sempre
// numa estação à parte:   LAB=<pasta> python estacao.py node janela_tela.mjs <bluescreen.exe> [porta]
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { clean, LABDIR, fresh, open, page, until, api, check, kill, sleep, failures, HOME, PORT, trust } from './janela.mjs';
const PY = fileURLToPath(new URL('./janela.py', import.meta.url)); const py = (...a) => execFileSync('python', [PY, ...a.map(String)], { encoding: 'utf8' }).trim();
await fresh(HOME); fs.mkdirSync(HOME, { recursive: true });
fs.writeFileSync(HOME + '/window.json', JSON.stringify({ welcome: false, w: 900, h: 600, x: 30000, y: 30000, max: false, dark: false, caption: '#D9E3F5' }));
const o = open([], { BLUESCREEN_JANELA: '', BLUESCREEN_BANDEJA: '1' });
try {
  const p = await page(o, PORT); await until(() => p.js(`typeof S==='object'&&S.started===true`)); await sleep(500);
  const h = () => py(o.p.pid, 'lista').split('\n').find(l => l.includes('BlueScreenLychee|')).split('|')[0]; const H = h(); const rect = () => py(o.p.pid, 'ret', H).split(' ').map(Number);
  const say = m => p.js(`ipc.postMessage(${JSON.stringify(JSON.stringify(m))})`); const size = () => p.js(`innerWidth+'x'+innerHeight`);
  const is = async (f, v) => await until(async () => await f() === v, 5000) >= 0;
  const shape = () => rect().slice(0, 4).join(); // com um projeto aberto a página não volta sozinha às boas-vindas
  await trust(PORT, LABDIR); await p.js(`openProject(${JSON.stringify(LABDIR)})`); await until(() => p.js(`!!S.project&&!document.body.classList.contains('welcome')`)); await sleep(900);
  const screen = await p.js(`[screen.width,screen.height,screen.availHeight].join()`); const [sw, sh, ah] = screen.split(',').map(Number);
  const r0 = rect(); check('guardada numa tela que não existe mais, volta para a que existe', r0[0] >= 0 && r0[0] < sw && r0[1] < sh, r0.join() + ' tela ' + screen);
  await say({ type: 'theme', dark: true, caption: '#0F1A2E' });
  const normal = shape(); await say({ type: 'max' }); await sleep(700);
  check('maximizar: a página cobre a área livre, sem sobra', await is(size, `${sw}x${ah}`), await size()); check('a página sabe', await p.js(`document.documentElement.classList.contains('maxed')`));
  await say({ type: 'fullscreen', on: true }); await sleep(700); check('tela cheia a partir da maximizada', await is(size, `${sw}x${sh}`) && shape() === `0,0,${sw},${sh}`, shape());
  await say({ type: 'fullscreen', on: true }); await say({ type: 'fullscreen', on: false }); await sleep(700); check('sair volta à maximizada', await is(size, `${sw}x${ah}`), await size());
  await say({ type: 'max' }); await sleep(700); check('restaurar volta ao tamanho', await is(shape, normal), shape() + ' era ' + normal);
  await say({ type: 'fullscreen', on: true }); await sleep(500); await say({ type: 'fullscreen', on: false }); await sleep(500); check('tela cheia e volta', await is(shape, normal), shape());
  await say({ type: 'min' }); await sleep(500); await api('activate', '', { 'x-bluescreen': 'takeover' }); await sleep(600); check('minimizada volta quando chamada', await is(shape, normal));
  await say({ type: 'welcome', on: true }); await sleep(600); check('boas-vindas: pequena', await is(size, '920x620'), await size()); await say({ type: 'welcome', on: false }); await sleep(700); check('e volta', await is(shape, normal), shape());
  await say({ type: 'max' }); await sleep(1300); check('maximizada, guarda o tamanho de antes', (j => j.max === true && j.w === rect.w || j.w === +normal.split(',')[2])(JSON.parse(fs.readFileSync(HOME + '/window.json'))));
  let said = ''; const pick = api('project/pick').then(async r => said = await r.text()).catch(e => said = String(e)); let box; await until(() => (box = py(o.p.pid, 'lista').split('\n').find(l => l.includes('|#32770|1|'))), 6000); check('escolher pasta: a caixa do Windows abre', !!box, box || said); await sleep(500);
  if (box) { const own = +py(o.p.pid, 'dona', box.split('|')[0]); check('e fica por cima da janela', own === +H, own + ' ' + H); py(o.p.pid, 'posta', box.split('|')[0], 0x111, 2, 0); check('cancelar', (await pick) === '{"path":null}'); }
  // nada que a página mande chega a um erro dentro de uma chamada do Windows
  const junk = await p.js(`(()=>{let s=1;const r=n=>(s=(s*48271)%2147483647)%n;const w=()=>{let t='';for(let i=r(40);i>0;i--)t+=String.fromCharCode([r(128),r(65536),0xd800+r(2048)][r(3)]);return t};
    const kinds=['shown','theme','drag','resize','min','max','fullscreen','zoom','focus','welcome','devtools','connect','disconnecT','titulo'];const v=()=>[w(),r(1e9),-r(1e9),1e300,-1e300,null,true,[],{},[[[]]]][r(10)];
    for(let i=0;i<1500;i++){if(i%50===0)document.title=w();ipc.postMessage(r(2)?w():JSON.stringify({type:r(8)?['zoom','theme','resize','connect'][r(4)]:kinds[0],factor:v(),dark:v(),caption:v(),dir:v(),on:v(),url:v()}))}
    ipc.postMessage('['.repeat(200000));ipc.postMessage('{"type":'.repeat(50000));ipc.postMessage('{"type":"zoom","factor":'+'9'.repeat(5000)+'}');document.title='x'.repeat(2000000);document.title='\\ud800';return 1})()`);
  await sleep(2500); check('1.500 mensagens de lixo', junk === 1 && o.code === null, o.out.slice(-200)); await say({ type: 'zoom', factor: 1 });
  await p.js(`for(const u of ['http://[','http://a:b@c:99999/','https://\\ud800','blob:','blob:http://','//','http:///','\\\\\\\\srv\\\\x','x'.repeat(100000),'https://'+'a'.repeat(100000)])try{window.open(u)}catch{}`, true); await sleep(800); check('endereços tortos', o.code === null);
  for (let i = 0; i < 400; i++) { if (i % 100 === 0) py(o.p.pid, 'mover', H, 10 + i, 10, 300 + i, 200 + i); } await sleep(300);
  check('de pé, com a página viva', o.code === null && await p.js('1+1') === 2 && !/runtime error|trace/.test(o.out));
  await p.js(`document.title='BlueScreen'`); py(o.p.pid, 'posta', H, 0x10, 0, 0); await sleep(500); check('na bandeja', !+py(o.p.pid, 'lista').split('\n').find(l => l.includes('BlueScreenLychee|')).split('|')[2]);
  await api('quit', '', { 'x-bluescreen': 'takeover' }); check('sair', await until(() => o.code === 0, 6000) >= 0, String(o.code));
} catch (e) { check('sem erro no teste', false, e.stack); }
await clean([o], [HOME]); console.log(failures() ? `${failures()} falhas` : 'tudo certo', o.out.slice(-300)); await sleep(300); process.exit(failures() ? 1 : 0);
