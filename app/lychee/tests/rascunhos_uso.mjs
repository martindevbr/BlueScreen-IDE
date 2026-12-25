// O que não foi salvo volta: cada caso, e depois mortes do programa inteiro em instantes quaisquer enquanto se digita.
//   LAB=<pasta de trabalho> node rascunhos_uso.mjs <bluescreen.exe> [porta] [mortes]
import fs from 'node:fs';
import { open, page, until, sleep, check, failures, kill, clean, fresh, api, trust, HOME, LABDIR, PORT } from './janela.mjs';
const N = +(process.argv[4] || 60), P = LABDIR.replaceAll('\\', '/') + '/rasc', all = [];
const q = (v) => JSON.stringify(v), D = HOME + '/rascunhos';
await fresh(HOME); await fresh(P); fs.mkdirSync(P); 
const put = (f, t) => fs.writeFileSync(`${P}/${f}`, t), got = (f) => fs.readFileSync(`${P}/${f}`, 'utf8');
const kept = () => fs.existsSync(D) ? fs.readdirSync(D).filter(f => f.endsWith('.json')).length : 0;
put('a.txt', 'um\r\ndois\r\ntrês\r\n'); put('b.js', 'let b = 1;\n'); put('c.txt', 'c1\nc2\nc3\nc4\nc5\n'); put('d.txt', 'some\n'); put('.env', 'SENHA=1\n'); put('w.txt', 'ação\n'.normalize());
put('g.log', Array.from({ length: 60000 }, (_, i) => `linha ${i} ${'x'.repeat(40)}`).join('\n') + '\n');
let o, w;
process.on('uncaughtException', (e) => { console.error(e); all.forEach(kill); process.exit(1); });
const start = async () => { o = open([]); all.push(o); w = await page(o); await until(() => w.js('!!window.BS && S.started && !!BS.drafts.id && !!editor || (!!window.BS && !!BS.drafts && !!BS.drafts.id && S.projects !== undefined)')); await sleep(300); };
const die = async () => { w.close(); kill(o); await until(() => o.code !== null); };
const file = (f) => w.js(`openFile(${q(f)}, 'editor').then(() => S.active.path)`);
const type = async (t) => w.cmd('Input.insertText', { text: t });
const at = (l, c) => w.js(`editor.setPosition({lineNumber:${l},column:${c}}); editor.focus()`);
const tab = (f) => w.js(`(() => { const t = S.tabs.find(t => t.path === ${q(f)} && !t.owner); return t && { text: t.model ? t.model.getValue() : null, dirty: t.dirty, conflict: t.conflict && t.conflict.n, gone: !!t.gone, kind: t.kind || '' }; })()`);

await start(); await trust(PORT, P);
await w.js(`openProject(${q(P)})`); await until(() => w.js(`!!S.project && !!monaco`));
await file('a.txt'); await at(2, 3); await type('XX'); await file('b.js'); await at(1, 1); await type('// novo\n');
await file('c.txt'); await at(5, 3); await type(' meu'); await file('d.txt'); await type('texto ');
await file('.env'); await type('NOVA=2 ');
await file('w.txt'); await type('fim ');
check('guardados', await until(() => kept() === 5, 6000) >= 0, kept());
check('.env não vai para o disco', !fs.readdirSync(D).filter(f => !f.endsWith('.viva')).some(f => fs.readFileSync(`${D}/${f}`, 'utf8').includes('SENHA')));
await w.shot('rascunho-antes'); await w.js(`BS.settings.open('geral')`); await sleep(500); await w.shot('rascunho-config'); await w.cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: false }); await sleep(300); await w.shot('rascunho-config-390'); await w.cmd('Emulation.clearDeviceMetricsOverride'); await w.js(`BS.settings.close()`);
await die();
put('c.txt', 'c1 de fora\nc2\nc3\nc4\nc5\n'); fs.rmSync(`${P}/d.txt`); put('b.js', '/* de fora */ let b = 1;\n');
await start(); await until(() => w.js(`S.tabs.length >= 5 && !document.querySelector('.busy.on')`)); await sleep(800);
let t = await tab('a.txt'); check('a.txt voltou', t?.text === 'um\r\ndoXXis\r\ntrês\r\n' && t.dirty, q(t));
t = await tab('c.txt'); check('mudado fora em outra linha: mesclado', t?.text === 'c1 de fora\nc2\nc3\nc4\nc5 meu\n' && t.dirty && !t.conflict, q(t));
t = await tab('b.js'); check('mudado fora na mesma linha: conflito', t?.conflict >= 1 && t.text.startsWith('// novo'), q(t));
t = await tab('d.txt'); check('apagado: o texto está numa aba', t?.gone && t.text === 'texto some\n', q(t));
check('.env não voltou', !(await tab('.env')));
await w.js(`activate(S.tabs.find(t => t.path === 'a.txt'))`);
await w.shot('rascunho-depois');
await w.js(`(async()=>{ const t = S.tabs.find(t => t.path === 'a.txt' && !t.owner); await saveTab(t); })()`);
check('salvo: gravou e o rascunho saiu', got('a.txt') === 'um\r\ndoXXis\r\ntrês\r\n' && await until(() => kept() === 4) >= 0, kept());
await w.js(`(async()=>{ const t = S.tabs.find(t => t.path === 'd.txt'); await saveTab(t); })()`); check('apagado: salvar recria', got('d.txt') === 'texto some\n');
await w.js(`askClose(S.tabs.find(t => t.path === 'c.txt' && !t.owner))`); await until(() => w.js(`!!document.querySelector('#clsDrop')`)); await w.js(`document.querySelector('#clsDrop').click()`);
check('fechado sem salvar: sai', await until(() => kept() === 2) >= 0, kept());
await file('a.txt'); await at(1, 1); await type('z'); await until(() => kept() === 3); await w.js(`editor.trigger('x','undo')`);
check('desfeito até o que está no disco: sai', await until(() => kept() === 2) >= 0, kept());
// arquivo grande
await w.js(`openFile('g.log','editor')`); await until(() => w.js(`S.active.kind === 'big' && S.active.bv && S.active.bv.done`)); await w.js(`bvEdit(S.active, 1000, {col:1})`); await until(() => w.js(`!!S.active.bv.seg`)); await sleep(200);
const inBig = (x) => w.js(`S.active.bv.ed.trigger('keyboard', 'type', { text: ${q(x)} })`);
await inBig('AAA'); await sleep(1500); await inBig('BBB'); await sleep(1500);
check('grande: um passo só no desfazer', (await w.js(`S.active.bv.undo`)) === 1, await w.js(`S.active.bv.undo`));
await die(); await start(); await until(() => w.js(`S.tabs.some(t => t.kind === 'big' && t.dirty)`));
check('grande: voltou', (await (await api(`big/lines?project=${encodeURIComponent(P)}&file=g.log&from=1000&count=1`)).text()).includes('AAABBBlinha 1000') && (await tab('g.log'))?.dirty);
// sair sem salvar
await w.js(`document.querySelectorAll('dialog,.scrim').length; BS_APP_QUIT()`); await until(() => w.js(`!!document.querySelector('#quitDrop')`)); await w.js(`document.querySelector('#quitDrop').click()`);
await until(() => o.code !== null); check('sair sem salvar: nada fica', kept() === 0, kept());

// mortes: o texto de volta é um começo do que se digitou, e perde no máximo uns 2 s
let lost = 0, worst = 0, broken = 0, savedLoss = 0, waited = 0;
put('m.txt', '');
for (let i = 0; i < N; i++) {
  await start();
  await until(() => w.js('!!S.project && !!monaco')); await w.js(`openFile('m.txt','editor')`);
  const was = (await tab('m.txt'))?.text ?? ''; const log = [[Date.now(), was]]; let cur = was, diskText = null;
  await w.js(`editor.focus(); editor.setPosition(editor.getModel().getPositionAt(1e9))`);
  const end = Date.now() + 300 + Math.random() * 3500, viaPage = i % 4 === 3; let n = 0;
  while (Date.now() < end) {
    const s = `${i}.${n++} `; await type(s); cur += s; log.push([Date.now(), cur]);
    if (Math.random() < .03) { const c = cur; w.js('save()').then(() => { diskText = c; }); }
    await sleep(Math.random() * 60);
  }
  if (viaPage) { // só a parte da página cai; o programa segue e a janela volta sozinha ou é reaberta
    w.cmd('Page.crash'); await sleep(200);
  }
  const t0 = Date.now(); await die(); await start(); await until(() => w.js('!!S.project && !!monaco'));
  // com rascunho, o texto é o da aba, quando ela chegar; sem ele, o do disco
  const early = await tab('m.txt'), due = await w.js(`BS.drafts.ready().then(l => l.some(d => d.file === 'm.txt'))`); if (due && !early) waited++;
  if (due && await until(() => tab('m.txt')) < 0) console.log('  a aba do rascunho não veio', i);
  const back = (await tab('m.txt'))?.text ?? got('m.txt');
  const hit = log.findLast(([, x]) => x === back);
  if (!hit) { broken++; console.log('  não confere', i, q(back.slice(-60)), q(cur.slice(-60))); }
  else { const late = t0 - hit[0]; if (back !== cur) { worst = Math.max(worst, late); lost += late > 2600; } }
  if (got('m.txt') !== '' && !cur.startsWith(got('m.txt'))) savedLoss++;
  if (i % 10 === 9) { await w.js(`(async()=>{ const t = S.tabs.find(t => t.path === 'm.txt'); if (t) { t.model.setValue(''); await saveTab(t); } })()`); }
  await die();
}
check(`${N} mortes digitando: nada trocado`, broken === 0 && savedLoss === 0, `${broken} ${savedLoss}`);
check(`${N} mortes digitando: no máximo uns 2 s perdidos`, lost === 0, `pior ${worst} ms; a aba ainda não estava lá em ${waited}`);
await clean(all); await fresh(P);
console.log(failures() ? `${failures()} falhas` : 'tudo certo'); process.exit(failures() ? 1 : 0);
