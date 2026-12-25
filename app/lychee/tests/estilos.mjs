// Os estados da página e a comparação do estilo de antes com o de agora, na mesma página aberta (ver estilos.py).
// Em cada estado e largura: as duas fotos e os valores calculados de cada elemento e dos pseudo-elementos dele.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { LAB, limit, trust, cmd, js, shot, until, type, key, sleep, errs, failed, port, end } from './cdp.mjs';
const only = process.argv[5] || '', P = LAB + '/amostra', before = JSON.parse(fs.readFileSync(LAB + '/antes.json', 'utf8'));
const web = fileURLToPath(new URL('../../wwwroot/', import.meta.url)), text = f => fs.readFileSync(web + f, 'utf8');
const files = [...text('index.html').matchAll(/<link rel="stylesheet" href="((?!vendor\/)[^"]+)"/g)].map(m => m[1]);
clearTimeout(limit); setTimeout(() => { console.error('passou de dez minutos'); process.exit(3); }, 600000).unref();
let bad = 0; const report = (what, list) => { if (list.length) { bad += list.length; console.log(`${what}: ${list.length} valores diferentes\n  ` + list.slice(0, 12).join('\n  ')); } };

// ---------- o que roda na página ----------
const tools = (old, names) => {
  const links = names.map(n => document.querySelector(`link[href^="${n}"]`)), first = links[0];
  const mine = old.map(t => { const s = document.createElement('style'); s.textContent = t; first.before(s); s.disabled = true; return s; });
  // as propriedades que algum dos dois estilos usa; as outras não têm como mudar
  const props = new Set(); const walk = rules => { for (const r of rules) { if (r.style) for (const p of r.style) if (!p.startsWith('--')) props.add(p); if (r.cssRules) walk(r.cssRules); } };
  for (const s of [...links, ...mine]) walk(s.sheet.cssRules);
  const list = [...props];
  const still = () => { for (let i = 0; i < 2; i++) for (const a of document.getAnimations()) { try { if (a.effect.getComputedTiming().endTime === Infinity) { a.pause(); a.currentTime = 300; } else a.finish(); } catch { a.cancel(); } } };
  const use = async which => { for (const s of mine) s.disabled = which !== 'antes'; for (const l of links) l.sheet.disabled = which === 'antes'; document.body.offsetWidth; still(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); still(); await new Promise(r => setTimeout(r, 60)); still(); };
  const name = e => { const a = []; for (; e && e.tagName !== 'HTML' && a.length < 4; e = e.parentElement) a.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].map(c => '.' + c).join('')); return a.join(' > '); };
  // valores de cada elemento e dos pseudo-elementos dele, um texto por elemento
  const read = (all, win = window) => all.map(e => ['', '::before', '::after'].map(p => { const c = win.getComputedStyle(e, p || null); return p && c.content === 'none' ? '' : list.map(k => c.getPropertyValue(k)).join('\u0001'); }));
  const diff = (all, x, y, title = name) => { const out = []; all.forEach((e, i) => { if (e.isConnected) for (const p of [0, 1, 2]) if (x[i][p] !== y[i][p]) { const u = x[i][p].split('\u0001'), v = y[i][p].split('\u0001'); out.push(title(e, i) + ['', '::before', '::after'][p] + ' ' + (u.length !== v.length ? 'existe só num deles' : list.map((k, n) => u[n] !== v[n] ? `${k}: ${u[n]} => ${v[n]}` : '').filter(Boolean).slice(0, 5).join('; '))); } }); return out; };
  const live = () => [...document.querySelectorAll('body, body *')].filter(e => !e.closest('.monaco-editor, .monaco-diff-editor, .xterm, svg *, #splash, script'));
  window.T = { use, read, diff, live, list, links, mine, still };
  return list.length;
};
// ---------- os estados ----------
const click = s => js(`document.querySelector(${JSON.stringify(s)})?.click()`);
const theme = t => js(`document.documentElement.dataset.theme!=='${t}'&&BS.appearance.toggle()`);
const shut = async () => { await js(`closeMenu();seClose();BS.settings.close();document.querySelectorAll('.scrim:not([hidden]) [data-close],.scrim:not([hidden]) .dlg-x').forEach(x=>x.click());document.querySelectorAll('.scrim:not([hidden]),#updBack,#depsCard').forEach(x=>x.hidden=true);document.querySelectorAll('.toast,.nf-pop,.bb-win').forEach(x=>x.classList.contains('bb-win')?x.hidden=true:x.remove());1`); };
const ev = (x, y) => `{preventDefault(){},stopPropagation(){},clientX:${x},clientY:${y},currentTarget:document.querySelector('#btnSaveMenu'),target:document.querySelector('#btnSaveMenu')}`;
const cfg = id => ['config-' + id, () => js(`BS.settings.open('${id}')`), 900];
const reply = (route, body) => js(`(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u.url||u).includes('/api/${route}')?Promise.resolve(new Response(${JSON.stringify(JSON.stringify(body))},{headers:{'content-type':'application/json'}})):f(u,o);return 1})()`);
const flow = { name: 'Vigiar o site', active: false, nodes: [{ id: 't', type: 'trigger.schedule', params: { mode: 'interval', every_minutes: 5 }, position: [60, 80] }, { id: 's', type: 'util.text', params: { text: 'mudou' }, position: [320, 80] }], edges: [{ from: 't', from_port: 'out', to: 's', to_port: 'in' }] };
const states = [
  ['inicio', () => 0, 600],
  ['projeto', () => js(`openProject(${JSON.stringify(P.replaceAll('/', '\\'))}).then(()=>1)`), 2500],
  ['editor', () => js(`openFile('src/app.js','editor').then(()=>1)`), 1800],
  ['sujo', async () => { await js(`editor.focus();editor.setPosition({lineNumber:5,column:1})`); await type('// não salvo '); }, 500],
  ['diff', () => js(`openFile('src/app.js','diff').then(()=>1)`), 1500],
  ['markdown', () => js(`openFile('README.md','editor').then(()=>1)`), 2000],
  ['imagem', () => js(`openFile('foto.png','editor').then(()=>1)`), 1000],
  ['grande', () => js(`openFile('grande.log','editor').then(()=>1)`), 1800],
  ['busca', async () => { await js(`openSearch('all').then(()=>1)`); await type('soma'); }, 1800],
  ['menu-salvar', () => js(`saveMenu(${ev(1000, 60)})`), 300],
  ['menu-arquivo', () => js(`fileMenu(${ev(200, 200)},'src/app.js',false)`), 300],
  ['projetos', () => js(`projectSwitcher()`), 500],
  ['novo-projeto', () => js(`newProjectDialog()`), 500],
  ['novo-arquivo', () => js(`BS.newFile.open('src').then(()=>1)`), 700],
  ['novo-rapido', () => js(`BS.newFile.quick('src').then(()=>1)`), 700],
  ['apagar', () => js(`deletePath('novo.txt',false)`), 500],
  ['ramos', () => js(`branchDialog().then(()=>1)`), 900],
  ['cofre', () => js(`BS.vault.open().then(()=>1)`), 800],
  ['cofre-nova', () => click('#vtAdd'), 500, 'fica'],
  ['agentes', () => js(`BS.aiClis.open()`), 1200],
  ['runtimes', () => js(`BS.sdk.open()`), 2500],
  ...['geral', 'editor', 'aparencia', 'atalhos', 'rede', 'terminal', 'sobre'].map(cfg),
  ['git', () => js(`setTool('changes')`), 1800],
  ['git-tela', () => js(`BS.pages.open('changes')`), 2000],
  ['historico', async () => { await js(`showHistory().then(()=>1)`); await sleep(1200); await click('.commit.hc .ch'); }, 1200],
  ['problemas', () => js(`setTool('project');lintProject().then(()=>1)`), 1200],
  ['build', () => js(`document.querySelector('#buildCon').hidden=false;setTool('build')`), 1800],
  ['terminal', async () => { await js(`void BS.terminal.open(S.project.path,'cmd')`); await until(`!!document.querySelector('.tm-tab:not(.dead)')`); }, 1500],
  ['depurar', () => js(`document.querySelector('#dbgCon').hidden=false`), 900],
  ['doca-direita', () => js(`BS.layout.move('termCon','right')`), 900],
  ['plugins', async () => { await js(`BS.layout.move('termCon','bottom');document.querySelectorAll('#termCon,#dbgCon,#buildCon,#problems').forEach(x=>x.hidden=true);setTool('plugins');BS.pages.open('plugins')`); }, 2500],
  ['plugin', () => js(`BS.pluginStore.open('loja-um')`), 1500],
  ['plugins-seus', async () => { await js(`BS.pluginStore.open(null)`); await sleep(500); await js(`[...document.querySelectorAll('.ps-navlist button')].find(b=>/Instalados/.test(b.textContent))?.click()`); }, 900],
  ['automator', async () => { await js(`api('automator/flows',{},{method:'POST',body:${JSON.stringify(JSON.stringify(flow))}}).then(()=>1)`); await js(`setTool('automator');BS.pages.open('automator')`); await sleep(1500); await js(`[...document.querySelectorAll('.am-side *')].find(e=>!e.children.length&&e.textContent.trim()==='Vigiar o site')?.click()`); }, 1200],
  ['agenda', () => js(`BS.pages.open('agenda')`), 1200],
  ['faltam-dependencias', async () => { await reply('deps/check', [{ kind: 'node', dir: '', label: 'npm', reason: 'falta a pasta node_modules', sample: ['nada-disso'], missing: 3, commands: ['npm install'], tool: 'npm', tool_ok: true }]); await js(`BS.deps.check(true).then(()=>1)`); }, 900],
  ['atualizar', async () => { await reply('update/check', { available: true, behind: 2, version: '1.0.0', remoteVersion: '1.1.0', remoteHead: 'x', upstream: 'GitHub', size: 5e6, commits: [{ subject: 'Uma mudança', author: 'Ana', when: 'ontem', hash: 'abc1234' }, { subject: 'Outra' }] }); await js(`BS.update.check(true,false).then(()=>1)`); }, 900],
  ['avisos', () => js(`toast('Deu certo','ok');toast('Deu errado','err');toast('Cuidado','warn')`), 200],
  ['arrumar-barra', () => js(`stripArrange(true)`), 500],
];
const wide = `(()=>{const W=innerWidth;return [...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!(r.width>0&&r.height>0&&r.right>W+1&&s.visibility!=='hidden')||e.closest('.monaco-editor,.monaco-diff-editor,.xterm,svg *,.am-canvas'))return false;for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p);if(o.overflowX!=='visible'&&p.getBoundingClientRect().right<=W+1)return false}return true}).slice(0,4).map(e=>e.tagName+(e.id?'#'+e.id:'')+'.'+e.className)})()`;
// texto que não cabe na própria caixa e some sem reticências
const clipped = `[...document.querySelectorAll('body *')].filter(e=>{if(!e.offsetWidth||e.closest('.monaco-editor,.monaco-diff-editor,.xterm,textarea,select')||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return false;const s=getComputedStyle(e);return e.scrollWidth>e.clientWidth+1&&s.display!=='inline'&&s.overflowX==='hidden'&&s.textOverflow!=='ellipsis'}).slice(0,6).map(e=>e.className+' '+e.textContent.trim().slice(0,40))`;
const sizes = [['1280', 1280, 'dark'], ['1024', 1024, 'light'], ['768', 768, 'dark'], ['390', 390, 'light']];

await until(`typeof S==='object' && S.started===true`); await sleep(1500); await trust(port, P);
const quiet = 'document.head.insertAdjacentHTML("beforeend","<style>*{caret-color:transparent!important}.cursors-layer,.xterm-cursor,#busy{visibility:hidden!important}</style>")'; await js(quiet);
console.log('propriedades', await js(`(${tools})(${JSON.stringify(before)},${JSON.stringify(files)})`));
const t0 = Date.now(); let photos = 0;
for (const [name, go, wait, stay] of states) {
  if (!stay && name !== 'inicio') await shut(); const r = await go(); if (String(r).startsWith('ERRO')) console.log(name, String(r).slice(0, 200)); await sleep(wait);
  if (only && !name.includes(only)) continue;
  for (const [n, w, th] of sizes) {
    // nas larguras do meio, um estado a cada quatro: cada foto custa tempo
    if (w !== 1280 && w !== 390 && states.findIndex(s => s[0] === name) % 4 !== (w === 768 ? 1 : 3)) continue;
    // no celular o painel lateral cobre o editor: só fica aberto nos estados dele
    await js(`document.querySelector('#app').classList.toggle('no-tool',${w === 390 && !/^(projeto|git|historico|automator|arrumar.*)$/.test(name)})`);
    await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: false }); await theme(th); await sleep(w === 1280 ? 150 : 350);
    const id = `${name}-${n}`;
    // relógio, cursor e carregamento mexem sozinhos: a foto só difere se três tentativas diferirem
    let d; for (let n = 0; n < 3; n++) {
      await js(`(async()=>{await T.use('antes');window.V=T.live();window.X=T.read(V)})()`); await shot(id + '-antes');
      d = await js(`(async()=>{await T.use('agora');return T.diff(V,X,T.read(V))})()`); await shot(id + '-agora');
      if (['antes', 'agora'].map(x => fs.readFileSync(`${LAB}/prints/e-${id}-${x}.png`, 'base64')).every((x, _, l) => x === l[0])) break; await sleep(300);
    }
    photos++;
    report(id, Array.isArray(d) ? d : [String(d)]);
  }
  for (const w of [375, 768, 1024, 1280]) { await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: false }); await sleep(120);
    const over = await js(wide); if (over.length) console.log(`passa da borda em ${name}-${w}:`, over.join(' , ').slice(0, 300));
    const cut = await js(clipped); if (cut.length) console.log(`texto cortado em ${name}-${w}:`, cut.join(' , ').slice(0, 400)); }
  await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }); await js(`document.querySelector('#app').classList.remove('no-tool')`);
}
console.log(`${photos} pares de fotos em ${Math.round((Date.now() - t0) / 1000)} s`);
console.log('erros da página', errs.slice(0, 5)); const c = bad ? 1 : 0; await js(`document.querySelectorAll('.tm-tab .x').forEach(x=>x.click())`); process.on('exit', () => { process.exitCode = c; }); await end();
