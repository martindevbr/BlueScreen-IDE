// O segredo da página: vale ao recarregar e noutra aba, serve imagens e o terminal, e outro servidor desta máquina
// aberto no mesmo navegador não recebe nada. Mesmos argumentos do uso.mjs.
import fs from 'node:fs'; import http from 'node:http';
import { LAB, trust, cmd, js, shot, until, sleep, errs, failed, W, port, end } from './cdp.mjs';
const P=`${LAB}/uso-entrada-${port}-${W}`; fs.rmSync(P,{recursive:true,force:true}); fs.mkdirSync(P,{recursive:true});
fs.writeFileSync(P+'/a b.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));
fs.writeFileSync(P+'/LEIA.md','# Um\n\n![foto](a%20b.png)\n');
let bad=0; const check=(w,ok,x='')=>{if(!ok)bad++;console.log((ok?'ok     ':'FALHOU ')+w+(x!==''?'  ('+x+')':''));};
const ready=()=>until(`typeof S==='object' && S.started===true`);
const at=`http://127.0.0.1:${port}/`; const seen=[]; const secret=/[0-9a-f]{64}/;
const other=http.createServer((q,r)=>{seen.push(q.url+' '+JSON.stringify(q.headers));r.setHeader('content-type','text/html');r.end('<title>vizinho</title><p>vizinho</p>');});
await new Promise(ok=>other.listen(0,'127.0.0.1',ok)); const next=`http://127.0.0.1:${other.address().port}/`;
await ready();
check('o endereço volta limpo', await js(`location.href`)===at); check('nenhum cookie', (await cmd('Network.getCookies',{urls:[at]})).result.cookies.length===0);
await trust(port,P); await js(`openProject(${JSON.stringify(P.replaceAll('/','\\'))}).then(()=>1)`); await sleep(800);
const shows=(x)=>until(`(()=>{const i=${x};return !!i&&i.complete&&i.naturalWidth===1})()`,6000);
await js(`openFile('a b.png','editor').then(()=>1)`); check('imagem do projeto', await shows(`document.querySelector('[data-img]')`)>=0);
await js(`(()=>{const i=document.createElement('img');i.id='deplug';i.src='/api/raw?project='+encodeURIComponent(S.project.path)+'&file=a%20b.png';document.body.append(i)})()`);
check('imagem com o endereço feito por um plugin', await shows(`document.querySelector('#deplug')`)>=0); await js(`document.querySelector('#deplug').remove()`);
check('terminal', await js(`new Promise(ok=>{const w=new WebSocket('ws://'+location.host+'/api/terminal/ws?shell=cmd');w.onmessage=()=>{w.close();ok(true)};w.onerror=()=>ok(false)})`));
const naked=`(async()=>{const f=document.createElement('iframe');document.body.append(f);const r=await f.contentWindow.fetch('${at}api/config');f.remove();return r.status})()`;
check('sem o cabeçalho, nem daqui', await js(naked)===401);
// o vizinho, dentro da página, como pedido e como página da mesma aba
await js(`fetch('${next}pedido',{credentials:'include',mode:'no-cors'}).then(()=>1)`);
await js(`new Promise(ok=>{const f=document.createElement('iframe');f.src='${next}moldura';f.onload=()=>{f.remove();ok(1)};document.body.append(f)})`);
await cmd('Page.navigate',{url:next+'api/config'}); await until(`document.title==='vizinho'`);
check('o vizinho foi chamado', seen.length>=3, seen.length); check('e não recebeu segredo nenhum', !seen.some(s=>secret.test(s)||/cookie/i.test(s)));
check('nem o acha guardado', await js(`localStorage.length===0&&document.cookie===''`));
await cmd('Page.navigate',{url:at}); check('outra visita, sem entrada, abre', await ready()>=0); await js(`location.reload()`); await sleep(500); check('recarregar também', await ready()>=0);
await js(`localStorage.setItem('entrada','${'0'.repeat(64)}.${'0'.repeat(64)}');location.reload()`); check('a aba de antes diz o que houve', await until(`!!document.querySelector('#oldTab:not([hidden])')`)>=0); await sleep(500); await shot('e1-aba-antiga');
await js(`localStorage.removeItem('entrada');location.reload()`); await sleep(500); check('quem não entrou também', await until(`!!document.querySelector('#oldTab:not([hidden])')`)>=0);
console.log('erros',errs,'falhas',[...new Set(failed)].map(f=>f.slice(0,60)),bad,'problemas');
await cmd('Page.navigate',{url:'about:blank'}); other.close(); other.closeAllConnections(); await sleep(1500); fs.rmSync(P,{recursive:true,force:true,maxRetries:9,retryDelay:300}); await end();
