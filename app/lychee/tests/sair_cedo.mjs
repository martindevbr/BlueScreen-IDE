// Pedir para sair enquanto a página ainda carrega: nenhum pedido se perde. Já se perdeu, e a pessoa tinha de pedir de novo.
//   LAB=<pasta de trabalho> python estacao.py node sair_cedo.mjs <bluescreen.exe> [porta] [vezes]
import { fresh, open, page, until, api, sleep, clean, check, failures, HOME } from './janela.mjs';
const slow = [];
for (let i = 0; i < +(process.argv[4] || 20); i++) {
  await fresh(HOME); const o = open(), p = await page(o); await sleep(i % 10 * 40); p.close();
  await api('quit', '', { 'x-bluescreen': 'takeover' }); if (await until(() => o.code !== null, 12000) < 0) slow.push(i % 10 * 40 + ' ms'); await clean([o]);
}
check('sai em qualquer instante do carregamento', !slow.length, slow.join(', ')); process.exit(failures() ? 1 : 0);
