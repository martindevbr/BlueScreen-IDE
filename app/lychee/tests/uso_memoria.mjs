// Um navegador sem memória própria: o que a página lembrava volta do núcleo, e quem digita desde o primeiro instante
// não perde nenhuma letra.   LAB=<pasta> node uso_memoria.mjs <porta> <largura> <prefixo>
import fs from 'node:fs';
const port = process.argv[2], LAB = process.env.LAB.replaceAll('/', '\\'), P = LAB + '\\memoria', KEY = process.env.BLUESCREEN_CHAVE || 'chave-de-teste-chave-de-teste-chave-de-teste';
fs.rmSync(P, { recursive: true, force: true }); fs.mkdirSync(P); fs.writeFileSync(P + '\\nota.txt', 'fim\n');
const post = (n, b) => fetch(`http://127.0.0.1:${port}/api/${n}`, { method: 'POST', headers: { 'x-bluescreen-token': KEY }, body: JSON.stringify(b) }).then(r => r.status);
let bad = 0; const check = (w, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'ok    ' : 'FALHOU'} ${w}${x === '' ? '' : `  (${x})`}`); };
const q = JSON.stringify;
check('o núcleo guarda o que a página lembra', await post('page/state', { 'bs.project': q(P), 'bs.recents': q([P]), 'bs.recentInfo': q({ [P]: { name: 'memoria' } }), 'bs.fontSize': '17' }) === 200);
const { cmd, js, shot, until, sleep, errs, failed, end } = await import('./cdp.mjs');
await until(`typeof S !== 'undefined' && !!S.started && !!localStorage.getItem('bs.espelho')`); await sleep(2500);
// devagar de propósito: o instante entre a página pronta e a resposta do núcleo fica largo
await cmd('Network.emulateNetworkConditions', { offline: false, latency: 120, downloadThroughput: -1, uploadThroughput: -1 });
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `if (!localStorage.getItem('zerou')) { for (const k of Object.keys(localStorage)) if (k.startsWith('bs.')) localStorage.removeItem(k); localStorage.setItem('zerou', '1'); } localStorage.setItem('cargas', 1 + +(localStorage.getItem('cargas') || 0));` });

errs.length = failed.length = 0;
// a pasta vem no endereço: a página teria o que abrir mesmo sem a memória, e deixaria digitar antes de a buscar
await js(`location.href = '/?projeto=' + encodeURIComponent(${q(P)})`); await sleep(100);
const ready = await until(`typeof S !== 'undefined' && !!S.started && !!S.project`, 30000);
check('o projeto abriu sozinho', ready >= 0);
await js(`openFile('nota.txt')`); await until(`!!(window.monaco && typeof editor !== 'undefined' && editor && editor.getModel() && editor.getDomNode().offsetHeight)`);
await js(`editor.setPosition({ lineNumber: 1, column: 1 }); editor.focus()`);
let said = ''; for (let i = 0; i < 60; i++) { const c = 'abcdefghij'[i % 10]; await cmd('Input.insertText', { text: c }); said += c; await sleep(50); }
const got = await js(`typeof editor !== 'undefined' && editor && editor.getModel() ? editor.getModel().getLineContent(1) : 'sem editor'`);
check('as 60 letras digitadas desde o começo estão lá', got === said + 'fim', got);
check('as preferências voltaram', await js(`S.fontSize`) === 17, await js(`S.fontSize`));
check('a página recarregou uma vez só', await js(`localStorage.getItem('cargas')`) === '2', await js(`localStorage.getItem('cargas')`));
await sleep(6000);
const kept = await fetch(`http://127.0.0.1:${port}/api/page/state`, { headers: { 'x-bluescreen-token': KEY } }).then(r => r.json());
check('a cópia do núcleo continua completa', kept['bs.fontSize'] === '17' && kept['bs.project'] === q(P));
await shot('memoria'); check('sem erros na página', !errs.length && !failed.length, [...errs, ...failed].join(' | ').slice(0, 300));
await js(`S.tabs.forEach(t => { t.dirty = false; })`); console.log(bad ? `${bad} problema(s)` : 'tudo certo'); process.exitCode = bad ? 1 : 0;
if (bad) process.exit(1); await end();
