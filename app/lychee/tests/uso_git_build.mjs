// Git e build pela página: commit de um arquivo, branch nova, linha do tempo, uma tarefa, um programa que pergunta o
// nome e o Parar. Mesmos argumentos do uso.mjs; LAB/uso-git é criado e apagado aqui.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { LAB, trust, cmd, js, shot, until, type, key, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-git-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P+'/src',{recursive:true});
const git=(...a)=>execFileSync('git',a,{cwd:P,encoding:'utf8'});
const put=(f,t)=>fs.writeFileSync(P+'/'+f,t);
put('package.json','{"name":"exemplo","scripts":{"ola":"node src/ola.js","falha":"node -e process.exit(3)"}}'); put('src/ola.js',"console.log('olá do build');\n"); put('pergunta.py',"n=input('Nome: ')\nprint('oi '+n)\n"); put('LEIA.md','# Exemplo\n');
execFileSync('git',['init','-q','--bare','-b','main',P+'-remoto.git']); git('init','-q','-b','main'); for(const [k,v] of [['user.name','Teste'],['user.email','t@e.com'],['commit.gpgsign','false']])git('config',k,v);
git('add','-A'); git('commit','-qm','primeiro'); git('remote','add','origin',P+'-remoto.git'); git('push','-q','-u','origin','main'); put('LEIA.md','# Exemplo\nmudou\n'); put('novo.txt','novo\n');
await until(`typeof S==='object' && S.started===true`); await sleep(1200);
await trust(port,P); await js(`openProject(${JSON.stringify(P.replaceAll('/','\\'))}).then(()=>1)`); await sleep(1500);
const api=(r,q,b)=>js(`api(${JSON.stringify(r)},Object.assign({project:S.project.path},${JSON.stringify(q||{})})${b?`,{method:'POST',body:${JSON.stringify(JSON.stringify(b))}}`:''}).catch(e=>({erro:e.message}))`);
await js(`document.querySelector('[data-tool="vcs"],[data-tool="changes"],[data-tool="commit"]')?.click()`); await sleep(1500); await shot('g1-alteracoes');
console.log('commit', JSON.stringify(await api('vcs/commit',{}, {files:[{path:'LEIA.md',code:'M'}],message:'mudança pela página'})));
console.log('branch', JSON.stringify(await api('vcs/checkout',{}, {name:'feature/x',create:true})), JSON.stringify(await api('vcs/sync',{}, {action:'push'})));
await sleep(1500); await shot('g2-depois');
await js(`document.querySelector('[data-tool="build"]')?.click()`); await sleep(2000); await shot('g3-build');
const run=async(b,wait)=>{const r=await api('build/run',{}, Object.assign({project:P.replaceAll('/','\\')},b)); if(r.erro)return r; let x; for(let i=0;i<100;i++){x=await js(`api('build/read',{id:'${r.id}',from:0})`); if(wait&&x.prompt){await js(`api('build/input',{}, {method:'POST',body:JSON.stringify({id:'${r.id}',text:'Ana'})})`);wait=false;} if(x.status!=='running')break; await sleep(100);} return [x.status,x.exit,x.lines.slice(-4)];};
const info=await api('build/info',{}); const id=l=>info.tasks.find(t=>t.label===l)?.id;
console.log('ola', JSON.stringify(await run({task:id('ola')}))); console.log('falha', JSON.stringify(await run({task:id('falha')}))); console.log('pergunta', JSON.stringify(await run({file:'pergunta.py'},true)));
await js(`openFile('src/ola.js','editor').then(()=>1)`); await sleep(500); await key('F10','F10',121,2|8); await sleep(2500); await shot('g4-rodou');
console.log('erros', errs, 'falhas', [...new Set(failed)].filter(f=>!/501/.test(f)));
await js(`fetch('/api/sdk/list').then(r=>r.json()).then(j=>j.kinds.length)`);
await js(`location.href='about:blank'`); await sleep(2500); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300}); fs.rmSync(P+'-remoto.git',{recursive:true,force:true,maxRetries:5}); await end();
