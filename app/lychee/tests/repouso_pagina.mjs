// Memória do núcleo com uma página aberta: sem projeto, com um projeto e um arquivo, e um minuto parada; e o que a página
// pede enquanto ninguém mexe.   LAB=<pasta> python estacao.py node repouso_pagina.mjs <porta> 1280 z <pid do núcleo> <projeto> <arquivo>
import { execFileSync } from 'node:child_process';
import { trust, cmd, js, until, sleep, errs, port, end } from './cdp.mjs';
const [pid, P, FILE] = process.argv.slice(5);
const say = what => console.log(what.padEnd(34), execFileSync('powershell', ['-NoProfile', '-c', `$p=Get-Process -Id ${+pid}; [math]::Round($p.PrivateMemorySize64/1MB,1).ToString([cultureinfo]::InvariantCulture)+' MB '+$p.Threads.Count+' threads'`], { encoding: 'utf8' }).trim());
const asked = () => js(`(()=>{const m={};for(const e of performance.getEntriesByType('resource').filter(e=>e.startTime>(window.__de||0))){const k=e.name.replace(/^[a-z]+:..[^/]*/,'').split('?')[0];m[k]=(m[k]||0)+1}window.__de=performance.now();return Object.entries(m).map(([k,n])=>n+'x '+k).join('  ')})()`);
await until(`typeof S==='object' && S.started===true`); await sleep(5000); say('página, 5 s'); await asked();
await sleep(55000); say('página parada, 60 s'); console.log('  pediu:', await asked());
await trust(port, P); await js(`openProject(${JSON.stringify(P)}).then(()=>1)`); await sleep(1500); await js(`openFile(${JSON.stringify(FILE)}).then(()=>1)`);
await sleep(6000); say('projeto e arquivo, 8 s'); console.log('  pediu:', await asked());
await sleep(60000); say('projeto e arquivo parados, 60 s'); console.log('  pediu:', await asked());
console.log('erros', errs); await end();
