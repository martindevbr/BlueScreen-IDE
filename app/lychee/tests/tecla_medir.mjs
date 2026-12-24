// Da tecla à tinta, com arquivos de 1 MB e de 10 MB.   LAB=<pasta> node tecla_medir.mjs <bluescreen.exe> [porta] [sem]
// `sem`: com a guarda do que não foi salvo desligada.
// Compara as duas versões trocando o programa (e a página ao lado dele). Precisa da janela à vista: use estacao.py.
import fs from 'node:fs';
import { open, page, until, sleep, clean, fresh, trust, HOME, LABDIR, PORT } from './janela.mjs';
const P = LABDIR.replaceAll('\\', '/') + '/tecla';
await fresh(HOME); await fresh(P); fs.mkdirSync(P);
for (const mb of [1, 10]) fs.writeFileSync(`${P}/${mb}.txt`, Array.from({ length: mb * 16384 }, (_, i) => `linha ${String(i).padStart(7)} ${'abcdefghij'.repeat(5)}`.slice(0, 63)).join('\n') + '\n');
const o = open([], { BLUESCREEN_JANELA: '' }), w = await page(o);
await until(() => w.js('!!window.BS && S.started')); const off = process.argv.includes('sem'); await w.js(`(async () => { const c = await BS.drafts.config(); await BS.drafts.config({ ...c, off: ${off} }); })()`); await trust(PORT, P); await sleep(800);
await w.js(`openProject(${JSON.stringify(P)})`); await until(() => w.js('!!S.project && !!monaco')); await sleep(1500);
for (const mb of [1, 10]) {
  await w.js(`openFile('${mb}.txt','editor')`);
  if (mb === 10) { await until(() => w.js(`S.active.bv && S.active.bv.done`), 20000); await w.js(`bvEdit(S.active, 80000, {col:1})`); await until(() => w.js(`!!S.active.bv.seg`)); }
  await sleep(1000);
  const out = [];
  // em partes: uma resposta demorada demais se perde
  for (let part = 0; part < 6; part++) { out.push(...JSON.parse(await w.js(`(async () => {
    const ed = S.active.bv ? S.active.bv.ed : editor, out = []; ed.focus();
    for (let i = 0; i < 50; i++) {
      const t = performance.now(); ed.trigger('keyboard', 'type', { text: 'abcdefgh '[i % 9] }); const sync = performance.now() - t;
      await new Promise(r => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }));
      out.push([sync, performance.now() - t]); await new Promise(r => setTimeout(r, 25));
    }
    return JSON.stringify(out);
  })()`))); await sleep(900); }
  const q = (k, p) => +out.map(x => x[k]).sort((a, b) => a - b)[Math.floor(out.length * p)].toFixed(1);
  const r = JSON.stringify({ tecla: [q(0, .5), q(0, .95), q(0, .99)], tinta: [q(1, .5), q(1, .95), q(1, .99)] });
  console.log(`${off ? 'sem guardar' : 'guardando'}, ${mb} MB  mediana, 95%, 99% em ms: ${r}`);
}
await clean([o]); await fresh(P); process.exit(0);
