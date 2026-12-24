// A conferência embutida pela página: o erro aparece enquanto se digita, some quando se conserta, o que só a ferramenta
// diz fica até o próximo salvar, e o projeto inteiro. Mesmos argumentos do uso.mjs.
import fs from 'node:fs';
import { LAB, trust, js, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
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
await js(`lintProject().then(()=>1)`); await sleep(500);
const list=await js(`[...document.querySelectorAll('#probList .prob')].map(e=>e.querySelector('.file').textContent+' '+e.querySelector('.rule').textContent).join('|')`);
check('projeto inteiro',list==='b.kt unreachable|c.lua duplicate-key|d.ts unused-import',list); await shot('l2-projeto');
await js(`document.querySelector('#probList .prob').click()`); await sleep(1200); check('clicar abre o arquivo',await js('S.active.path')==='src/b.kt',await js('S.active.path'));
check('nenhum erro na página',errs.length===0&&failed.length===0,[errs,failed]); console.log(`${bad} problemas`);
await js(`location.href='about:blank'`); await sleep(2000); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300});
await end();
