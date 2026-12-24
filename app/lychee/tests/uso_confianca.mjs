// A pergunta de confiança pela página: uma pasta nova abre só para edição, nada dela roda, e a resposta vale na hora e
// na próxima vez. Mesmos argumentos do uso.mjs.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { LAB, js, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-conf-${port}-${W}`, WP=P.replaceAll('/','\\'); fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P,{recursive:true});
const git=(...a)=>execFileSync('git',a,{cwd:P,encoding:'utf8'}); git('init','-q','-b','main'); for(const [k,v] of [['user.name','T'],['user.email','t@e.com'],['commit.gpgsign','false']])git('config',k,v);
fs.writeFileSync(P+'/a.txt','um\n'); fs.writeFileSync(P+'/b.ts','const x: string = 1;\n'); git('add','-A'); git('commit','-qm','primeiro'); fs.writeFileSync(P+'/a.txt','dois\n');
// PROVA: uma chave da configuração do Git que dá nome a um programa; ele só deixa uma marca ao lado da pasta
const M=P+'-marca', K=process.env.PROVA; fs.rmSync(M,{force:true}); if(K)git('config',K,`echo rodou >> ${M}; echo`);
let bad=0; const check=(w,ok,x='')=>{if(!ok)bad++;console.log((ok?'ok     ':'FALHOU ')+w+(x!==''?'  ('+x+')':''));};
await until(`typeof S==='object' && S.started===true`); await sleep(1000);
await js(`openProject(${JSON.stringify(WP)}).then(()=>1)`);
check('a pergunta aparece', await until(`!!document.querySelector('#trustDlg:not([hidden])')`)>=0);
check('o botão da vez é "Só editar"', await js(`document.activeElement.id==='trNo'`)); check('diz a pasta e o que rodaria', await js(`document.querySelector('#trustDlg').textContent.includes(${JSON.stringify(WP)})&&(${!K}||document.querySelector('.trust-l').textContent.includes('echo rodou'))`));
await sleep(400); await shot('c1-pergunta');
check('cabe na tela', await js(`(()=>{const r=document.querySelector('#trustDlg .dlg-box').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&[...document.querySelectorAll('#trustDlg *')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline')})()`));
await js(`document.querySelector('#trNo').click()`); await sleep(1500);
check('só edição na barra', await js(`!document.querySelector('#stTrust').hidden`)); check('sem Git', await js(`S.summary&&S.summary.vcs===null`));
await js(`openFile('b.ts','editor').then(()=>1)`); await sleep(2500); check('nenhum servidor de linguagem', await js(`!document.querySelector('#stLsp')||document.querySelector('#stLsp').hidden`) && !failed.some(f=>f.includes('rpc/ws')));
check('salva', await js(`api('file',{project:S.project.path,file:'a.txt'}).then(()=>fetch('/api/file?project='+encodeURIComponent(S.project.path)+'&file=a.txt',{method:'PUT',body:'três\\n'})).then(r=>r.status)`)===200 && fs.readFileSync(P+'/a.txt','utf8')==='três\n');
check('tarefa recusada com o motivo', (await js(`api('build/run',{}, {method:'POST',body:JSON.stringify({project:S.project.path,custom:'x'})}).then(()=>'rodou',e=>e.message)`)).includes('só para edição'));
check('nada da pasta rodou', !fs.existsSync(M)); await shot('c2-so-edicao');
await js(`location.reload()`); await sleep(800); await until(`typeof S==='object' && S.started===true && !!S.project`); await sleep(1200);
check('na volta não pergunta de novo', await js(`!document.querySelector('#trustDlg:not([hidden])')&&S.trust==='nao'`));
await js(`document.querySelector('#stTrust').click()`); await until(`!!document.querySelector('#trustDlg:not([hidden])')`); await js(`document.querySelector('#trYes').click()`); await sleep(1500);
check('com o sim, o Git aparece', await until(`typeof S==='object'&&S.trust==='sim'&&!!S.summary&&S.summary.vcs==='git'`)>=0, await js(`JSON.stringify([S.trust,S.summary])`)); check('e o servidor de linguagem', await (async()=>{await js(`openFile('b.ts','editor').then(()=>1)`);return until(`(document.querySelector('#stLsp')?.textContent||'').includes('TypeScript')`,20000);})()>=0);
check('consultar não rodou o programa da pasta', !fs.existsSync(M)); await shot('c3-confia');
console.log('erros',errs,'falhas',[...new Set(failed)],bad,'problemas');
await js(`location.href='about:blank'`); await sleep(2500); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300}); fs.rmSync(M,{force:true}); await end();
