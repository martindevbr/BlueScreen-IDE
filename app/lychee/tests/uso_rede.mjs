// A página num aparelho da rede: PIN, projeto, salvar, espelho, e ser desconectado pelo PC. Mesmos argumentos do uso.mjs;
// a porta é a do núcleo, e a da rede é a seguinte.
import fs from 'node:fs';
import { LAB, KEY, trust, cmd, js, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-rede-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P,{recursive:true}); fs.writeFileSync(P+'/a.txt','um\n'); fs.writeFileSync(P+'/f.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));
let bad=0; const check=(w,ok,x='')=>{if(!ok)bad++;console.log((ok?'ok     ':'FALHOU ')+w+(x!==''?'  ('+x+')':''));}; const WP=JSON.stringify(P.replaceAll('/','\\'));
const pc=async(b,r='network')=>(await fetch(`http://127.0.0.1:${port}/api/${r}`,{method:b?'POST':'GET',headers:{'x-bluescreen-token':KEY},body:b&&JSON.stringify(b)})).json();
// no PC: ligar, e o que a tela mostra
await until(`typeof S==='object' && S.started===true`); await sleep(800); await trust(port,P); await js(`openProject(${WP}).then(()=>1)`); await sleep(500); await js(`BS.settings.open('rede')`); await sleep(600);
check('desligada de saída', await js(`!document.querySelector('#netToggle').classList.contains('on')&&document.querySelector('#netInfo').hidden`));
await js(`document.querySelector('#netToggle').click()`); check('liga', await until(`!document.querySelector('#netInfo').hidden`)>=0); await sleep(500); await shot('r1-pc');
const n=await pc(); if(!n.urls.every(u=>u.url.includes('//127.0.0.1:'))){await pc({enable:false});console.error('o núcleo precisa de BLUESCREEN_LAN_HOST=127.0.0.1');process.exit(2);}
check('mostra PIN e impressão', await js(`document.querySelector('#netPin').textContent===${JSON.stringify(n.pin)}&&document.querySelector('#netPrint').textContent===${JSON.stringify(n.print)}&&document.querySelector('#netClear').hidden`));
check('nada estoura', await js(`(()=>{const p=document.querySelector('#netPop');return [...p.querySelectorAll('*')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline'||getComputedStyle(e).textOverflow==='ellipsis')})()`));
// no aparelho
await cmd('Security.setIgnoreCertificateErrors',{ignore:true}); await cmd('Page.navigate',{url:`https://127.0.0.1:${port+1<=65535?+port+1:0}/`}); check('pede o PIN', await until(`!!document.querySelector('#login')&&!document.querySelector('#login').hidden`)>=0); await sleep(400); await shot('r2-pin');
await js(`(()=>{document.querySelector('#loginPin').value='000000';document.querySelector('#loginBtn').click()})()`); check('PIN errado diz', await until(`document.querySelector('#loginErr').textContent.includes('incorreto')`)>=0);
await js(`(()=>{document.querySelector('#loginPin').value=${JSON.stringify(n.pin)};document.querySelector('#loginBtn').click()})()`); check('entra', await until(`typeof S==='object'&&S.started===true&&S.remote===true&&document.querySelector('#login').hidden`)>=0); await sleep(1500);
await js(`openProject(${WP}).then(()=>1)`); await sleep(800); check('abre o projeto', await js(`!!S.project`)); check('sem a pergunta de confiança', await js(`!document.querySelector('#trustDlg:not([hidden])')`));
await js(`openFile('f.png','editor').then(()=>1)`); check('imagem', await until(`(()=>{const i=document.querySelector('[data-img]');return !!i&&i.complete&&i.naturalWidth===1})()`,6000)>=0);
await js(`openFile('a.txt','editor').then(()=>1)`); await until(`!!editor&&!!editor.getModel()`); await sleep(500); await js(`(()=>{editor.getModel().setValue('do celular\\n');return save?1:0})()`); await js(`Promise.resolve(save()).then(()=>1)`); await sleep(800); check('salva', fs.readFileSync(P+'/a.txt','utf8')==='do celular\n'); check('nada cobre o editor', await js(`(()=>{const r=document.querySelector('.monaco-editor').getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!e&&!!e.closest('.monaco-editor')})()`)); await shot('r3-aparelho');
await js(`document.querySelector('#mirrorToggle').click()`); check('espelho liga', await until(`!!MR.ws&&MR.ws.readyState===1&&MR.peers>=1`,6000)>=0);
await js(`location.reload()`); await sleep(500); check('recarregar não pede de novo', await until(`typeof S==='object'&&S.started===true&&document.querySelector('#login').hidden`)>=0); await sleep(1200);
// 401: antes do PIN. 403: o que é só do PC, e a página pergunta mesmo assim; nenhum pode virar aviso na tela
const known=/^401 |^403 \S+\/api\/(summary|network|deps\/check|plugins\/remote|logs\/heavy|update\/check|rpc\/tools|vault|settings)\b/, seen=[...new Set(failed)].filter(f=>!known.test(f)); check('nenhum outro pedido recusado', seen.length===0, seen.join(' ; '));
check('nenhum aviso de erro na tela', await js(`![...document.querySelectorAll('.toast,#toast')].some(t=>t.offsetParent&&/negad|permitid|só do PC|não atende/i.test(t.textContent))`));
const s=(await pc(null,'network/sessions')).sessions; await pc({revoke:s[0].id},'network/sessions'); await js(`api('projects').catch(()=>0)`); check('desconectado, volta ao PIN', await until(`!document.querySelector('#login').hidden`)>=0);
await pc({enable:false}); console.log('erros',errs,bad,'problemas'); await cmd('Page.navigate',{url:'about:blank'}); await sleep(1500); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300}); await end();
