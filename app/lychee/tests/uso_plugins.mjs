// Plugins e servidores de linguagem pela página: os de mentira de falsos/ (na pasta de dados do núcleo), a corrente de
// eventos, o servidor de linguagem do TypeScript de verdade, se a máquina o tem, e a janela de Plugins.
import fs from 'node:fs';
import { LAB, trust, js, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-plugins-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P,{recursive:true});
fs.writeFileSync(P+'/a.ts',"export function soma(a: number, b: number) { return a + b; }\nconst x: string = soma(1, 2);\n"); fs.writeFileSync(P+'/tsconfig.json','{"compilerOptions":{"strict":true}}');
fs.writeFileSync(P+'/x.eco','um\ndois\n');
console.log('página em', await until(`typeof S==='object' && S.started===true`), 'ms'); await sleep(1500);
console.log('ui do plugin', await js(`window.SO_UI`), await js(`window.DEP`));
await trust(port,P); await js(`openProject(${JSON.stringify(P.replaceAll('/','\\'))}).then(()=>1)`); await sleep(1000);
console.log('corrente', JSON.stringify(await js(`new Promise(ok=>{const v=[];const e=new EventSource('/api/corrente/eventos');window.E=e;e.onmessage=m=>{v.push(m.data);if(v.length===3)ok(v)};e.onerror=()=>ok(['erro',e.readyState,...v])})`)));
console.log('abertas', JSON.stringify(await js(`api('corrente/abertas')`)));
await js(`E.close()`); await sleep(1500); console.log('depois de fechar', JSON.stringify(await js(`api('corrente/abertas')`)));
console.log('lint do plugin', JSON.stringify(await js(`api('lint',{project:S.project.path,file:'x.eco'})`)));
const longo=await js(`(async()=>{const q={plugin:'p1'};const {id}=await api('plugin/proc',q,{method:'POST',body:JSON.stringify({program:'node',args:['-e','setInterval(()=>console.log("tic ação"),100)']})});let out='',next=0;for(let i=0;i<20&&out.length<30;i++){const r=await api('plugin/proc',{plugin:'p1',id,since:next,wait:1000});out+=r.chunks.map(c=>c.t).join('');next=r.next;}await api('plugin/proc',q,{method:'POST',body:JSON.stringify({action:'kill',id})});const f=await api('plugin/proc',{plugin:'p1',id,since:1e9,wait:3000});return [out.slice(0,30),f.done]})()`);
console.log('programa longo', JSON.stringify(longo));
await js(`openFile('a.ts','editor').then(()=>1)`);
console.log('servidor do TypeScript', await until(`[...document.querySelectorAll('.squiggly-error')].length>0`, 25000), 'ms até o erro aparecer');
await sleep(800); await shot('p1-typescript');

await js(`(document.querySelector('[data-tool="plugins"]')||{click(){}}).click()`); await sleep(3000); await shot('p2-plugins');
console.log('erros', errs, 'falhas', [...new Set(failed)]);
// fechar a página encerra o servidor de linguagem, que segura a pasta
await js(`location.href='about:blank'`); await sleep(2500); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300}); await end();
