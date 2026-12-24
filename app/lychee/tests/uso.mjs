// O caminho de quem usa: abre um projeto, edita e salva um arquivo Windows-1252, sofre uma mudança por fora, busca,
// usa o cmd e o PowerShell, abre um arquivo grande e toca no que ainda falta. Conta erros da página e respostas ruins.
import fs from 'node:fs';
import { LAB, trust, cmd, js, shot, until, type, key, sleep, errs, failed, t0, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.cpSync(LAB+'/amostra',P,{recursive:true});
fs.writeFileSync(P+'/latin.txt',Buffer.from('a\xE7\xE3o\r\nfim\r\n','latin1'));
const toasts=()=>js(`[...document.querySelectorAll('.toast')].map(x=>x.textContent).join(' | ')`);
await until(`typeof S==='object' && S.started===true && !document.querySelector('#splash:not([hidden]):not(.done)')`); await sleep(1500);
await trust(port,P); await js(`openProject(${JSON.stringify(P.replaceAll('/','\\'))})`); await sleep(1500);
console.log('abrir arquivo', await js(`openFile('latin.txt','editor').then(()=>editor.getValue())`)); await sleep(800);
await js(`editor.focus(); editor.setPosition({lineNumber:2,column:4})`); await type(' édito'); await sleep(300); await shot('3-editando');
console.log('sujo', await js(`S.active.dirty ?? (editor.getModel().getAlternativeVersionId())`));
await key('s','KeyS',83,2); await sleep(1200); console.log('gravado', JSON.stringify(fs.readFileSync(P+'/latin.txt').toString('latin1')), '| avisos', await toasts());
// mudança por fora com o arquivo limpo e depois sujo
fs.writeFileSync(P+'/latin.txt','trocado por fora\r\n'); await sleep(2500); console.log('por fora', JSON.stringify(await js(`editor.getValue()`)));
await js(`editor.focus()`); await type('meu '); fs.writeFileSync(P+'/latin.txt','de novo por fora\r\n'); await key('s','KeyS',83,2); await sleep(1500); await shot('4-conflito');
console.log('disco no conflito', JSON.stringify(fs.readFileSync(P+'/latin.txt','utf8')), await toasts());
await js(`document.querySelectorAll('.modal:not([hidden]) [data-close], .dlg:not([hidden]) [data-close]').forEach(x=>x.click())`);
fs.writeFileSync(P+'/criado-fora.txt','x'); await sleep(1500); console.log('na árvore', await js(`document.body.innerText.includes('criado-fora.txt')`));
await end2();
async function end2(){
 console.log('busca', JSON.stringify(await js(`api('search',{project:S.project.path,q:'conpty'}).then(r=>[r.files,r.hits.length])`)));
 await key('k','KeyK',75,0); await js(`(document.querySelector('#searchBox')||document.querySelector('#omni')||document.querySelector('.topsearch')||document.querySelector('header button'))?.click()`); await sleep(500); await type('pseudoconsole'); await sleep(1800); await shot('5-busca');
 await key('Escape','Escape',27); await sleep(300);
 await js(`void BS.terminal.open(S.project.path,'cmd')`); await until(`document.querySelector('.tm-tab:not(.dead)')!==null`); await sleep(1500);
 await type('echo ação 日本 & ver\r'); await sleep(900); await type('ping -t 127.0.0.1\r'); await sleep(2500);
 console.log('rodando', JSON.stringify(await js(`api('terminal/running',{pids:document.querySelector('.tm-tab').title.match(/PID (\\d+)/)[1]})`)));
 await key('c','KeyC',67,2); await sleep(800); await shot('6-terminal');
 await js(`void BS.terminal.open(S.project.path,'powershell')`); await sleep(3500); await type('Get-ChildItem | Select-Object -First 5\r'); await sleep(1500); await type('Write-Host "cor" -ForegroundColor Green\r'); await sleep(900); await shot('7-powershell');
 await js(`document.querySelector('#tmHide').click()`);
 let b=''; for(let i=0;i<60000;i++)b+=i+' linha comprida de registro com texto '+(i*7)+'\n'; fs.writeFileSync(P+'/grande.log',b); await sleep(800);
 await js(`openFile('grande.log','editor')`); await sleep(1800); await shot('8-grande');
 await js(`document.querySelector('[data-tool="build"]')?.click()`); await sleep(1200); await shot('9-falta'); console.log('avisos', await toasts());
 console.log('erros', errs, '\nfalhas', [...new Set(failed)].join('\n')); await js(`document.querySelectorAll('.tm-tab .x').forEach(x=>x.click())`); await end();
}
