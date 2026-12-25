// A conferência embutida pela página: o erro aparece enquanto se digita, some quando se conserta, o que só a ferramenta
// diz fica até o próximo salvar, e o projeto inteiro. Mesmos argumentos do uso.mjs.
import fs from 'node:fs';
import { LAB, trust, js, key, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-lint-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P+'/src',{recursive:true});
const files={'src/a.go':'package a\n\nfunc f() {\n\tg()\n}\n','src/b.kt':'fun f(): Int {\n  return 1\n  g()\n}\n','src/c.lua':'t = { a = 1, a = 2 }\n','src/d.ts':"import { x } from './y';\n",'src/A.java':'class A { int y = "s"; }\n'};
for(const [f,t] of Object.entries(files))fs.writeFileSync(P+'/'+f,t);
let bad=0; const check=(what,ok,seen)=>{ if(!ok)bad++; console.log(ok?'ok    ':'FALHOU',what,ok?'':JSON.stringify(seen)); };
const problems=()=>js(`(S.active.problems||[]).map(p=>p.line+':'+p.rule).join(' ')`), text=(t)=>js(`S.active.model.setValue(${JSON.stringify(t)})`);
const wait=async(want)=>{ let x; for(let i=0;i<60;i++){ x=await problems(); if(want(x))break; await sleep(100); } return x; };
await until(`typeof S==='object' && S.started===true`); await sleep(1000);
await trust(port,P); await js(`openProject(${JSON.stringify(P.replaceAll('/','\\'))}).then(()=>1)`); await sleep(1000);
await js(`openFile('src/a.go','editor').then(()=>1)`); await sleep(1500);
check('arquivo certo, nenhum aviso',await problems()==='',await problems());
await text('package a\n\nfunc f() {\n\tg(]\n}\n'); let x=await wait(p=>p!==''); check('erro enquanto digita',/4:syntax/.test(x),x); await shot('l1-ao-vivo');
await text(files['src/a.go']); x=await wait(p=>p===''); check('some quando se conserta',x==='',x);
await js(`openFile('src/A.java','editor').then(()=>runLint(S.active,true)).then(()=>1)`); x=await problems();
if(x){ await text('// oi\n'+files['src/A.java']); await sleep(1500); check('o que o javac disse fica enquanto se digita',await problems()===x,[x,await problems()]); await text(files['src/A.java']); } else console.log('sem JDK: parte do javac pulada');
await js(`openFile('src/d.ts','editor').then(()=>1)`); await sleep(500);
const T="it.only('a', () => {\n  debugger;\n});\n// eslint-disable-next-line no-debugger\ndebugger;\n";
fs.writeFileSync(P+'/src/e.test.ts',T);
await js(`window.ts0=tsDiagnostics; window.tsDiagnostics=()=>new Promise(()=>{}); openFile('src/e.test.ts','editor').then(()=>{ runLint(S.active,true); return 1; })`); x=await wait(p=>p!=='');
check('o que o núcleo achou não espera pelo TypeScript do editor',x==='1:focused-test 2:debugger',x); await js(`window.tsDiagnostics=ts0; runLint(S.active,true).then(()=>1)`); x=(await problems()).replace(/ \d+:TS\d+/g,''); check('um comentário cala só a regra e a linha dele',x==='1:focused-test 2:debugger',x);
// enquanto o servidor de linguagem ainda chega, o Monaco cancela o pedido e diz que não há conserto: pede-se de novo
const fix=async(line,title)=>{ await js(`editor.setPosition({lineNumber:${line},column:3}); editor.focus()`); for(let i=0;i<150;i++){ if(i%30===0) await js(`editor.trigger('t','editor.action.quickFix')`); if(await js(`[...document.querySelectorAll('.action-widget .action-item, .action-widget .monaco-list-row')].some(e=>e.textContent.includes(${JSON.stringify(title)}))`))break; await sleep(100); } await shot('l3-conserto-'+line); await key('Enter','Enter',13); await sleep(500); };
await fix(1,'Desfocar o teste'); await fix(2,'Remover'); x=await js('S.active.model.getValue()'); check('a lâmpada conserta',x===T.replace('.only','').replace('  debugger;\n','  \n'),x);
await js(`S.active.dirty=false; closeTab(S.active)`); fs.rmSync(P+'/src/e.test.ts');
await js(`lintProject().then(()=>1)`); await sleep(500);
const list=await js(`[...document.querySelectorAll('#probList .prob')].map(e=>e.querySelector('.file').textContent+' '+e.querySelector('.rule').textContent).join('|')`);
check('projeto inteiro',list==='b.kt unreachable|c.lua duplicate-key|d.ts unused-import',list); await shot('l2-projeto');
await js(`document.querySelector('#probList .prob').click()`); await sleep(1200); check('clicar abre o arquivo',await js('S.active.path')==='src/b.kt',await js('S.active.path'));
// o Monaco diz "Canceled" quando a aba fecha com a lâmpada ainda procurando
const real=errs.filter(e=>!String(e).startsWith('Canceled')); check('nenhum erro na página',real.length===0&&failed.length===0,[real,failed]); console.log(`${bad} problemas`);
await js(`location.href='about:blank'`); await sleep(2000); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300});
await end();
