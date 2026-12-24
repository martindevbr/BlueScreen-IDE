// Dez inícios no mesmo instante: sobra um programa, com uma janela, e nenhum pedido se perde.
//   LAB=<pasta de trabalho> node uma_so.mjs <bluescreen.exe> [porta] [rodadas]
// Quatro situações: nada aberto; o aberto está saindo; o aberto acabou de ser morto; o aberto continua.
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { open, page, until, sleep, check, failures, kill, clean, fresh, api, HOME } from './janela.mjs';
const N = +(process.argv[4] || 50), py = fileURLToPath(new URL('./janela.py', import.meta.url));
const wins = (o) => execFileSync('python', [py, String(o.p.pid), 'lista'], { encoding: 'utf8' }).split('\n').filter(l => l.includes('BlueScreenLychee|')).length;
// o WebView2 não abre a mesma pasta com argumentos diferentes: a porta de depuração é uma só
const dbg = 9385, start = () => { const o = open([], { WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${dbg} --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows` }); o.dbg = dbg; return o; };
await fresh(HOME); const all = [], bad = {}, seen = {}; let last = null, slow = 0;
process.on('uncaughtException', (e) => { console.error(e); all.forEach(kill); process.exit(1); });
for (let i = 0; i < N; i++) {
  const how = last ? ['saindo', 'morto', 'aberto', 'saindo'][i % 4] : 'nada'; seen[how] = (seen[how] || 0) + 1;
  if (how === 'saindo') { api('quit', '', { 'x-bluescreen': 'takeover' }).catch(() => {}); await sleep(Math.random() * 400); }
  if (how === 'morto') { kill(last); await sleep(Math.random() * 60); }
  const t = Date.now(), ten = Array.from({ length: 10 }, start); all.push(...ten); last && ten.push(last);
  const live = () => ten.filter(o => o.code === null);
  const one = await until(() => live().length === 1, 25000), o = live()[0]; slow = Math.max(slow, one);
  let why = '';
  if (one < 0) why = `${live().length} programas`;
  else if (await until(() => wins(o) === 1, 8000) < 0) why = `${wins(o)} janelas`;
  else { try { const p = await page(o); if (await until(() => p.js('S.started === true'), 15000) < 0) why = 'página parada'; p.close(); } catch (e) { why = 'sem página: ' + e.message; } }
  const failed = ten.filter(x => x.code !== null && x.code !== 0 && x !== last).map(x => `${x.code} ${x.out.trim().split('\n').pop()}`); if (!why && failed.length) why = `${failed.length} saíram com erro: ${failed[0]}`;
  if (how === 'aberto' && o !== last && !why) why = 'trocou de programa';
  if (why) { (bad[how] ||= []).push(why); console.log(`  rodada ${i} (${how}): ${why}, ${Date.now() - t} ms`); }
  last = o || null; if (!o) ten.forEach(kill);
}
for (const k of Object.keys(seen)) check(`${k}: ${seen[k]} rodadas de dez`, !bad[k], `${(bad[k] || []).length} com falha`);
console.log('       o mais demorado até sobrar um:', slow, 'ms');
await clean(all); console.log(failures() ? `${failures()} falhas` : 'tudo certo'); process.exit(failures() ? 1 : 0);
