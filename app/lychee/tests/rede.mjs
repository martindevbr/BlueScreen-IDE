// A rede local vista por um aparelho qualquer dela: adivinhar o PIN, usar a sessão de outro, sair da pasta, pedir o que é
// só do PC, continuar no espelho depois de posto para fora. Sobe o próprio núcleo, numa pasta temporária e só em 127.0.0.1.
//   node rede.mjs <porta livre; a da rede é a seguinte> [bluescreen.exe] [voltas do espelho]
import { core as bare } from './limpo.mjs'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import https from 'node:https'; import { randomBytes } from 'node:crypto'; import { execFileSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)), port=+process.argv[2], lan=port+1, EXE=process.argv[3]||path.join(HERE,'../../target/lychee/bluescreen.exe'), ROUNDS=+(process.argv[4]||25), KEY=randomBytes(32).toString('hex');
if(!(port>=4800&&port<4898)){console.error('porta entre 4800 e 4897: as do BlueScreen em uso ficam de fora');process.exit(2);}
const TOP=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'bs-rede-'))).replaceAll('\\','/'), LAB=TOP+'/lab', HOME=LAB+'/home-um'; fs.mkdirSync(HOME,{recursive:true}); fs.cpSync(path.join(HERE,'falsos/plugins'),HOME+'/plugins',{recursive:true});
const core=spawn(EXE,[LAB.replaceAll('/','\\'),'--no-open','--chave-de-teste='+KEY],{env:{...bare(),BLUESCREEN_HOME:HOME.replaceAll('/','\\'),BLUESCREEN_PORT:''+port,BLUESCREEN_LAN_PORT:''+lan,BLUESCREEN_LAN_HOST:'127.0.0.1',BLUESCREEN_BEACON_PORT:''+(port+2)},stdio:'ignore'});
let gone=false; core.on('exit',()=>gone=true); process.on('exit',()=>{core.kill();for(let i=0;i<9;i++){try{fs.rmSync(TOP,{recursive:true,force:true});return;}catch{Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,300);}}console.log('sobrou '+TOP);});
let bad=0; const check=(w,ok,x='')=>{if(!ok)bad++;console.log((ok?'ok     ':'FALHOU ')+w+(x!==''?'  ('+x+')':''));}; const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ask=(mod,p,method,path,headers={},body='')=>new Promise((ok)=>{const q=mod.request({host:'127.0.0.1',port:p,method,path,headers:{...headers,...(body?{'content-length':Buffer.byteLength(body)}:{})},rejectUnauthorized:false,agent:false},(r)=>{let t='';const c=r.socket.getPeerCertificate&&r.socket.getPeerCertificate();r.on('data',d=>t+=d);r.on('end',()=>ok({status:r.statusCode,headers:r.headers,text:t,cert:c,json(){try{return JSON.parse(t)}catch{return {}}}}));});q.on('error',e=>ok({status:0,text:e.message,headers:{},json:()=>({})}));q.end(body);});
const pc=(method,route,body)=>ask(http,port,method,'/api/'+route,{'x-bluescreen-token':KEY},body);
let K=''; const far=(method,route,body,headers={})=>ask(https,lan,method,route[0]==='/'?route:'/api/'+route,{...(K?{'x-bluescreen-chave':K}:{}),...headers},body);
// um WebSocket à mão: o do Node não deixa escolher cabeçalhos nem aceitar o certificado
const ws=(headers,mod=https,p=lan,at='/api/mirror/ws')=>new Promise(ok=>{const q=mod.request({host:'127.0.0.1',port:p,path:at,rejectUnauthorized:false,agent:false,headers:{connection:'Upgrade',upgrade:'websocket','sec-websocket-version':'13','sec-websocket-key':randomBytes(16).toString('base64'),...headers}},r=>{r.resume();ok({status:r.statusCode})});
 q.on('upgrade',(r,s,head)=>{const w={status:101,proto:r.headers['sec-websocket-protocol'],closed:0,got:[],end:()=>s.destroy(),
   say:t=>{const b=Buffer.from(t),n=b.length<126?Buffer.from([0x81,0x80|b.length]):Buffer.from([0x81,0xfe,b.length>>8,b.length&255]);if(!s.destroyed)s.write(Buffer.concat([n,Buffer.alloc(4),b]));}};
  let buf=head; const eat=()=>{while(buf.length>=2){let n=buf[1]&127,o=2;if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);o=4;}else if(n===127){if(buf.length<10)return;n=Number(buf.readBigUInt64BE(2));o=10;}if(buf.length<o+n)return;const k=buf[0]&15;if(k===8)w.closed=w.closed||performance.now();if(k===1)w.got.push([performance.now(),buf.toString('utf8',o,o+n)]);buf=buf.subarray(o+n);}};
  s.on('data',d=>{buf=Buffer.concat([buf,d]);eat();}); s.on('close',()=>w.closed=w.closed||performance.now()); s.on('error',()=>{}); eat(); ok(w);}); q.on('error',()=>ok({status:0})); q.end();});
const P=`${LAB}/rede-p`, OUT=`${LAB}-fora`; for(const d of [P,OUT]) fs.mkdirSync(d); fs.mkdirSync(P+'/.git'); fs.writeFileSync(P+'/.git/config','[core]\n'); fs.writeFileSync(P+'/a.txt','um\n'); fs.writeFileSync(OUT+'/s.txt','segredo'); execFileSync('cmd',['/c','mklink','/J',(P+'/atalho').replaceAll('/','\\'),OUT.replaceAll('/','\\')]);
const p=encodeURIComponent(P);

for(let i=0;i<100&&!gone&&(await pc('GET','session')).status!==200;i++) await sleep(100);
if(gone||(await pc('GET','session')).status!==200){console.error('o núcleo não abriu na porta '+port);process.exit(2);}
check('desligada de saída', (await pc('GET','network')).json().enabled===false && (await far('GET','session')).status===0);
let n=(await pc('POST','network','{"enable":true}')).json(); check('liga, com HTTPS', n.enabled&&!n.plain&&/^\d{6}$/.test(n.pin)&&n.urls[0].url===`https://127.0.0.1:${lan}`, JSON.stringify(n).slice(0,200));
const s0=await far('GET','session'); check('a página pede o PIN', s0.json().remote===true&&s0.json().authed===false); check('a impressão mostrada é a do certificado', s0.cert&&s0.cert.fingerprint256===n.print);
const plain=await ask(http,lan,'GET','/api/session'); check('sem TLS, só o caminho para o HTTPS', plain.status===308&&plain.headers.location.startsWith('https://'), plain.status);
check('a tela de entrada não traz segredo', /data-chave="-"/.test((await far('GET','/')).text)&&/data-chave="-"/.test((await far('GET','/?entrar='+'a'.repeat(64))).text));
const ticket=(await pc('POST','entrada')).json().entrar; check('a entrada do PC não vale pela rede', /data-chave="-"/.test((await far('GET','/?entrar='+ticket)).text));
for(const [m,r] of [['GET','config'],['GET','projects'],['GET',`file?project=${p}&file=a.txt`],['PUT',`file?project=${p}&file=a.txt`],['GET','plugins'],['GET','/plugins/so-ui.js'],['GET','network'],['POST','entrada'],['GET','network/beacon']]) check('sem PIN: '+m+' '+r.slice(0,20), (await far(m,r)).status===401);
check('o token dos programas não vale pela rede', (await far('GET','config','',{'x-bluescreen-token':KEY})).status===401); check('dizer que veio do porteiro também não', (await far('GET','network/beacon','',{'x-bluescreen-lan':'x'})).status===401&&(await ask(http,port,'GET','/api/config',{'x-bluescreen-lan':'x'.repeat(48),'x-lan-ip':'127.0.0.1'})).status===403);
check('nome no lugar do IP', (await far('GET','session','',{host:'evil.com:'+lan})).status===403); check('outro site', (await far('POST','login',`{"pin":"${n.pin}"}`,{origin:'https://evil.com'})).status===403&&(await far('POST','login','{"pin":"1"}',{origin:`http://127.0.0.1:${lan}`})).status===403);

// adivinhar: 60 de uma vez
const t=Date.now(); const tries=await Promise.all(Array.from({length:60},(_,i)=>far('POST','login',`{"pin":"${String(100000+i)}"}`))); const count=c=>tries.filter(r=>r.status===c).length;
check('60 tentativas ao mesmo tempo: 5 conferidas', count(401)===5&&count(429)===55, `${count(401)} erradas, ${count(429)} recusadas, ${Date.now()-t} ms`);
check('e nem o PIN certo entra agora', (await far('POST','login',`{"pin":"${n.pin}"}`)).status===429);
await pc('POST','network','{"enable":false}'); check('desligar fecha a porta', (await far('GET','session')).status===0);
n=(await pc('POST','network','{"enable":true}')).json(); const s1=await far('GET','session'); check('o certificado é o mesmo', s1.cert&&s1.cert.fingerprint256===n.print, s1.status||s1.text);
const inn=await far('POST','login',`{"pin":"${n.pin}"}`); K=(inn.json().entrada||'').split('.')[0]; const files=(inn.json().entrada||'').split('.')[1]; check('entra com o PIN', inn.status===200&&K.length===48&&!inn.headers['set-cookie'], inn.status+' '+inn.text.replace(/[0-9a-f]{20,}/g,'…'));
const after=(await pc('GET','network')).json(); check('o PIN usado já não serve', after.pin!==n.pin);
check('dentro', (await far('GET','session')).json().authed===true); const net=(await far('GET','config')).json(); check('quem entrou não vê o PIN', net.network&&net.network.pin===null);
check('só os plugins feitos para a rede', (net.plugins||[]).every(x=>x.lan)&&(await far('GET','/plugins/so-ui.js')).status===403, (net.plugins||[]).length);
check('lê e grava na pasta', (await far('GET',`file?project=${p}&file=a.txt`)).status===200&&(await far('PUT',`file?project=${p}&file=a.txt`,'dois\n')).status===200&&fs.readFileSync(P+'/a.txt','utf8')==='dois\n');
check('imagem com a chave dos arquivos', (await ask(https,lan,'GET',`/api/raw?project=${p}&file=a.txt&chave=${files}`)).status===200&&(await ask(https,lan,'GET',`/api/file?project=${p}&file=a.txt&chave=${files}`)).status===401);
const e=encodeURIComponent; for(const f of ['../../lab-fora/s.txt','atalho/s.txt','.git/config',' .git/config','/.git/config','.GIT./config','GIT~1/config','a.txt:x','C:/Windows/win.ini','//127.0.0.1/c$/Windows/win.ini']){ const r=await far('GET',`file?project=${p}&file=${e(f)}`), w=await far('PUT',`file?project=${p}&file=${e(f)}`,'x'), a=await far('POST',`file/new?project=${p}`,JSON.stringify({path:f})); check('fora da pasta: '+f, r.status>=400&&w.status>=400&&(a.status>=400||f[1]==='/'&&fs.existsSync(P+f.slice(1))), [r.status,w.status,a.status].join()); }
const bin=await far('POST',`file/new?project=${p}`,'{"path":".git/hooks/x","content":"x"}',{'content-type':'application/octet-stream'}); check('o mesmo com o corpo em binário', bin.status===403&&!fs.existsSync(P+'/.git/hooks'), bin.status);
for(const d of [OUT,P+'/.git',P+'/atalho',LAB+'/home-um','C:/Windows']) check('projeto fechado: '+d.split('/').slice(-2).join('/'), (await far('GET','tree?project='+e(d))).status===403&&(await far('GET','project/info?path='+e(d))).status===403&&(await far('GET','projects?root='+e(d))).status===403);
for(const [m,r,b] of [['POST','build/run','{}'],['GET','terminal/shells'],['GET','terminal/ws?shell=cmd'],['GET','rpc/ws?tool=x'],['GET','capture/ws'],['POST',`vcs/commit?project=${p}`,'{}'],['POST',`file/delete?project=${p}`,'{"paths":["a.txt"]}'],['POST',`file/move?project=${p}`,'{}'],['POST','settings','{}'],['GET','vault'],['POST','plugin/exec?plugin=p1','{}'],['GET','plugin/secrets?plugin=p1'],['GET','plugin/data?plugin=so-ui'],['GET','automator/flows'],['POST','automator/run','{}'],['POST','network','{"enable":false}'],['GET','network'],['GET','network/sessions'],['POST','quit'],['POST','shutdown'],['POST','entrada'],['POST',`trust?project=${p}`,'{"trust":true}'],['POST','project/new','{}'],['GET','reveal?path=C:/'],['POST','update/apply','{}'],['GET','corrente/eventos'],['DELETE',`file?project=${p}&file=a.txt`]]) { const r1=await far(m,r,b); check('só do PC: '+m+' '+r.split('?')[0], r1.status===403||r1.status===404||r1.status===405, r1.status); }
// outra pessoa com a sessão roubada: em 127.0.0.1 todos têm o mesmo endereço; o teste de unidade cobre os outros
const O={origin:`https://127.0.0.1:${lan}`}; check('espelho sem sessão', (await ws(O)).status===401); check('espelho de outra origem', (await ws({origin:'https://evil.com','sec-websocket-protocol':'bluescreen, '+K})).status===403);
const m=await ws({...O,'sec-websocket-protocol':'bluescreen, '+K}); check('espelho com a sessão', m.status===101&&m.proto==='bluescreen');
const list=(await pc('GET','network/sessions')).json().sessions; check('o PC vê o aparelho', list.length===1&&!JSON.stringify(list).includes(K));
check('e o põe para fora', (await pc('POST','network/sessions',JSON.stringify({revoke:list[0].id}))).status===200&&(await far('GET','config')).status===401);
for(let i=0;i<300&&!m.closed;i++) await sleep(10); check('o espelho dele fecha junto', m.closed>0);
check('e não abre de novo', (await ws({...O,'sec-websocket-protocol':'bluescreen, '+K})).status===401);

// Muitas vezes, com o PC editando sem parar: nada do que ele fizer depois da resposta pode chegar a quem saiu.
const mine=await ws({'x-bluescreen-token':KEY,origin:`http://127.0.0.1:${port}`},http,port); check('a janela do PC no espelho', mine.status===101);
let n1=0, later=0, seenAll=0, open=0, worst=-Infinity, late=0, behind=0; const tick=setInterval(()=>{for(let i=0;i<5;i++)mine.say(JSON.stringify({t:'tool',n:++n1}));},1);
for(let k=0;k<ROUNDS;k++){
  const pin=(await pc('GET','network')).json().pin, e=(await far('POST','login',`{"pin":"${pin}"}`)).json().entrada; if(!e){check('entra de novo',false,k);break;}
  const w=await ws({...O,'sec-websocket-protocol':'bluescreen, '+e.split('.')[0]}); if(w.status!==101){check('espelho de novo',false,w.status);break;}
  for(let i=0;i<300&&w.got.length<5;i++) await sleep(5); await sleep(k%7);
  const id=(await pc('GET','network/sessions')).json().sessions[0].id, opening=k%2?ws({...O,'sec-websocket-protocol':'bluescreen, '+e.split('.')[0]}):null;
  await pc('POST','network/sessions',JSON.stringify({revoke:id})); const at=performance.now(), upTo=n1;
  for(let i=0;i<300&&!w.closed;i++) await sleep(10); if(!w.closed)open++; else worst=Math.max(worst,w.closed-at);
  await sleep(50); const other=opening&&await opening; if(other&&other.status===101){for(let i=0;i<300&&!other.closed;i++) await sleep(10); if(!other.closed)open++;}
  for(const x of [w,...(other&&other.got?[other]:[])]) for(const [t,m] of x.got){const n=JSON.parse(m).n||0; if(JSON.parse(m).t!=='tool')continue; seenAll++; if(n>upTo)later++; if(t>at){late++;behind=Math.max(behind,t-at);}}
  w.end(); if(other&&other.end)other.end();
}
clearInterval(tick); mine.end();
check(`${ROUNDS} saídas: nenhum espelho fica aberto`, open===0, `o mais demorado fechou ${Math.abs(worst).toFixed(1)} ms ${worst>0?"depois":"antes"} da resposta`);
check('nada feito depois da resposta chega', seenAll>ROUNDS&&later===0, `${seenAll} mensagens; ${late} já a caminho chegaram até ${behind.toFixed(1)} ms depois`);
const np=(await pc('POST','network','{"enable":true,"plain":true}')).json(); check('sem criptografia, só escolhendo', np.plain===true&&np.print===''&&(await ask(http,lan,'GET','/api/session')).json().remote===true);
await pc('POST','network','{"enable":false}'); check('desligada no fim', (await ask(http,lan,'GET','/api/session')).status===0);
execFileSync('cmd',['/c','rmdir',(P+'/atalho').replaceAll('/','\\')]); core.kill(); for(let i=0;i<50&&!gone;i++) await sleep(100); console.log(bad,'problemas'); process.exit(bad?1:0);
