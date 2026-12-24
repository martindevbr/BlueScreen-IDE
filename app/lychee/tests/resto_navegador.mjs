// Depois de sair, o navegador da janela sai também? Mede quanto ele demora, com e sem o que se fez antes.
//   python estacao.py node resto_navegador.mjs <bluescreen.exe> <porta>
import { clean, fresh, open, page, until, api, check, sleep, failures, HOME, browsers } from './janela.mjs';
const odd = u => p => p.js(`try{window.open(${u})}catch{}`, true);
const cases = {
  'nada': async () => {},
  'http://[': odd("'http://['"),
  'conta e porta tortas': odd("'http://a:b@c:99999/'"),
  'blob:': odd("'blob:'"),
  '//': odd("'//'"),
  'vazio': odd("''"),
  '100 mil letras': odd("'x'.repeat(100000)"),
  'site de 100 mil letras': odd("'https://'+'a'.repeat(100000)"),
  'lixo': p => p.js(`(()=>{for(let i=0;i<1500;i++)ipc.postMessage('x'+i);ipc.postMessage('['.repeat(200000));document.title='x'.repeat(2000000);document.title='a'})()`),
  'fechada para a bandeja': p => p.js(`ipc.postMessage('{"type":"hide"}')`),
};
for (const [name, act] of Object.entries(cases)) {
  await fresh(HOME); const o = await open(); const p = await page(o); await until(() => p.js('S.started===true')); await act(p); await sleep(800); p.close();
  await api('quit', '', { 'x-bluescreen': 'takeover' }); await until(() => o.code !== null, 8000);
  const t = await until(() => browsers(HOME).length === 0, 12000); check(`${name}: o navegador saiu`, t >= 0, t + ' ms'); await clean([o]);
}
process.exit(failures() ? 1 : 0);
