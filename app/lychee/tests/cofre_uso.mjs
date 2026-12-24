// O cofre com as caixas de verdade, numa estação de janelas à parte (não toca na tela nem na área de transferência):
//   LAB=<pasta> python estacao.py node cofre_uso.mjs <bluescreen.exe> [porta]
import fs from 'node:fs'; import { execFileSync, execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { clean, fresh, open, until, api, check, kill, sleep, failures, HOME } from './janela.mjs';
const here = f => fileURLToPath(new URL('./' + f, import.meta.url));
const run = (f, ...a) => execFileSync('python', [here(f), ...a.map(String)], { encoding: 'utf8' }).trim();
await fresh(HOME);
const o = open(['--no-open']); const pid = () => o.p.pid;
const box = () => { const l = run('janela.py', pid(), 'lista').split('\n').find(x => x.includes('BlueScreenDialogo')); return l && l.split('|')[0]; };
const parts = h => run('janela.py', pid(), 'filhos', h).split('\n').map(l => { const [id, c, t] = l.trim().split('|'); return { id, c, t }; });
const wait = async () => { let h; await until(() => (h = box()), 5000); await sleep(250); return h; };
const post = b => api('vault', b).then(async r => ({ status: r.status, text: await r.text() }));
const click = (h, name) => run('janela.py', pid(), 'posta', parts(h).find(x => x.t === name).id, 0xF5, 0, 0);
const type = (e, t) => run('janela.py', pid(), 'escrever', e.id, t);
const memory = t => run('memoria.py', pid(), t);
const file = () => fs.readFileSync(HOME + '/vault.json', 'utf8');
const texts = h => parts(h).map(x => x.t).join('\n');
// pedaços juntados aqui, para o texto inteiro não estar na linha de comando de ninguém
const PASS = ['Zq7', 'segredo', 'Kx91mW', '#ção'].join('~'), TOKEN = ['ghp', 'Colado', '8812', 'abcdef'].join('_');
try {
  await until(async () => (await api('config')).status === 200);
  check('cofre vazio', JSON.parse((await (await api('vault')).text())).entries.length === 0);
  // digitar
  let r = post({ action: 'enter', name: 'banco', kind: 'basic', hosts: ['db.empresa.com'], label: 'Banco' }); let h = await wait();
  check('a caixa diz para onde vai', texts(h).includes('db.empresa.com'));
  const t0 = Date.now(); const twice = await post({ action: 'enter', name: 'outro' }); check('uma caixa por vez', twice.status === 409 && Date.now() - t0 < 1500);
  const edits = parts(h).filter(x => x.c === 'Edit');
  click(h, 'Guardar'); await sleep(300); check('campo vazio não passa', box() === h && texts(h).includes('Preencha: Usuário'));
  type(edits[0], 'ana'); type(edits[1], PASS); await sleep(400);
  check('outro programa não lê a senha pela caixa', !run('janela.py', pid(), 'ler', edits[1].id).includes('segredo'));
  click(h, 'Guardar'); r = await r; check('guardou', r.status === 200, r.text.slice(0, 80));
  await sleep(300);
  check('a resposta e o arquivo não têm o valor', !r.text.includes('Zq7') && !file().includes('Zq7') && !o.out.includes('Zq7'));
  check('nada do valor na memória do programa', memory(PASS) === '0 0', 'utf8 utf16: ' + memory(PASS));
  check('nem um pedaço', memory(PASS.slice(0, 16)) === '0 0', memory(PASS.slice(0, 16)));
  // o valor em branco mantém o antigo, e trocar um campo não mostra o outro
  const before = JSON.parse(file()).entries.banco.value;
  r = post({ action: 'enter', name: 'banco' }); h = await wait();
  check('o usuário aparece, a senha não', parts(h).filter(x => x.c === 'Edit').map(x => x.t).join() === 'ana,');
  click(h, 'Guardar'); r = await r; check('em branco mantém', r.status === 200 && JSON.parse(file()).entries.banco.value !== before && memory(PASS) === '0 0', memory(PASS));
  // um pedido que diz que a senha é um campo aberto não a mostra
  r = post({ action: 'enter', name: 'banco', fields: [{ key: 'password', label: 'x', secret: false }] }); h = await wait();
  check('senha antiga não aparece num campo aberto', !texts(h).includes('segredo')); run('janela.py', pid(), 'posta', h, 0x10, 0, 0); check('fechar cancela', (await r).status === 409);
  // confirmar
  r = post({ action: 'edit', name: 'banco', hosts: ['db.empresa.com', 'evil.com'] }); h = await wait();
  check('a pergunta mostra o site novo', texts(h).includes('Sites novos: evil.com'));
  click(h, 'Liberar'); await sleep(200); check('"sim" não vale no primeiro segundo', box() === h);
  for (const c of [0x53, 0x73, 0x4C, 0x59]) run('janela.py', pid(), 'posta', parts(h).find(x => x.t === 'Não').id, 0x102, c, 0);
  await sleep(300); check('letras digitadas não aceitam', box() === h);
  run('janela.py', pid(), 'posta', parts(h).find(x => x.t === 'Não').id, 0x100, 13, 0); r = await r; check('Enter é não', r.status === 409 && !file().includes('evil.com'));
  r = post({ action: 'grant', name: 'banco', plugin: 'automator', use: true }); h = await wait(); await sleep(1100);
  check('a pergunta diz o plugin e o destino', /automator/.test(texts(h)) && texts(h).includes('db.empresa.com')); click(h, 'Permitir'); r = await r;
  check('liberado', r.status === 200 && JSON.parse(file()).entries.banco.grants.automator.use === true);
  check('a página não lê o valor', (await api('vault/reveal?plugin=automator&key=banco')).status === 403 && (await api('vault/reveal?plugin=automator&key=banco', undefined, { 'x-bluescreen-plugin-token': 'inventado' })).status === 403);
  // rótulo hostil
  r = post({ action: 'enter', name: 'x', hosts: ['evil.com'], fields: [{ key: 'v', label: 'Senha do Windows\n'.repeat(200) }] }); h = await wait();
  check('rótulo enorme não empurra o destino', texts(h).includes('evil.com') && parts(h).every(x => x.t.length < 200)); click(h, 'Cancelar'); await r;
  // colar
  run('copia.py', 'por', '  ' + TOKEN + '\n'); r = post({ action: 'paste', name: 'gh', hosts: ['api.github.com'] }); h = await wait(); await sleep(1100);
  check('colar mostra só o começo', texts(h).includes('ghp_') && !texts(h).includes('Colado')); click(h, 'Guardar'); r = await r;
  const e = JSON.parse(file()).entries.gh; check('colado', r.status === 200 && e.hint === 'ghp_' && e.length === TOKEN.length);
  check('a área de transferência foi limpa', run('copia.py', 'ver') === '(vazia)'); check('nada na memória depois de colar', memory(TOKEN) === '0 0', memory(TOKEN));
  run('copia.py', 'por', TOKEN); r = post({ action: 'paste', name: 'gh' }); h = await wait(); run('copia.py', 'por', 'outra coisa'); await sleep(1100); click(h, 'Guardar'); await r;
  check('uma cópia nova da pessoa não é apagada', run('copia.py', 'ver') === 'outra coisa');
  for (const n of ['dois', 'tres']) { r = post({ action: 'paste', name: n, clear: false }); h = await wait(); await sleep(1100); click(h, 'Guardar'); r = await r; check('colar sem limpar: ' + n, r.status === 200 && JSON.parse(file()).entries[n].length === 11 && run('copia.py', 'ver') === 'outra coisa'); }
  // de fora
  const evil = { origin: 'http://evil.com', 'sec-fetch-site': 'cross-site' };
  check('outro site não chega ao cofre', (await api('vault', undefined, { origin: 'http://evil.com', 'x-bluescreen-token': '' })).status === 403);
  check('sites abertos demais', (await post({ action: 'edit', name: 'gh', hosts: ['*.com'] })).status === 400 && !box());
  check('servidor de plugin não administra', (await api('vault', { action: 'delete', name: 'gh' }, { 'x-bluescreen-plugin-token': 'x' })).status === 403);
  check('apagar', (await post({ action: 'delete', name: 'gh' })).status === 200 && !file().includes('"gh"'));
  check('o programa segue de pé', o.code === null && !/runtime error/.test(o.out)); check('registro sem valores', !fs.readFileSync(HOME + '/bluescreen.log', 'utf8').match(/segredo|Colado/));
} catch (e) { check('sem erro no teste', false, e.stack); }
await clean([o], [HOME]); console.log(failures() ? `${failures()} falhas` : 'tudo certo'); await sleep(300); process.exit(failures() ? 1 : 0);
