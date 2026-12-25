// Olha a página de verdade: abre o Edge escondido e usa a porta de depuração dele.
//   LAB=<pasta de trabalho> node <teste>.mjs <porta do núcleo> <largura> <prefixo dos prints>
// A pasta LAB precisa ter um repositório em amostra/; os prints vão para LAB/prints.
import './limpo.mjs'; import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs';
export const LAB=(process.env.LAB||'').replaceAll('\\','/'); if(!LAB){console.error('defina LAB');process.exit(2);}
export const KEY=process.env.BLUESCREEN_CHAVE||'chave-de-teste-chave-de-teste-chave-de-teste';
// a página entra por um endereço de uso único; sem a rota, abre direto
export const enter=async(port,query='')=>{ const r=await fetch(`http://127.0.0.1:${port}/api/entrada`,{method:'POST',headers:{'x-bluescreen-token':KEY}}).then(r=>r.ok?r.json():{}).catch(()=>({})); return `http://127.0.0.1:${port}/${query}${r.entrar?(query?'&':'?')+'entrar='+r.entrar:''}`; };
export const trust=(port,dir)=>fetch(`http://127.0.0.1:${port}/api/trust?project=${encodeURIComponent(dir)}`,{method:'POST',headers:{'x-bluescreen-token':KEY},body:'{"trust":true}'}).then(r=>r.status).catch(()=>0);
const [,, port, width='1280', pre='x', mode='full'] = process.argv; const W=+width, H=W<500?800:800;
const dir=`${LAB}/edge-${port}-${W}-${process.pid}`; const dbg=9300+(process.pid%500);
const e=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new',`--remote-debugging-port=${dbg}`,`--user-data-dir=${dir}`,`--window-size=${W},${H}`,'--no-first-run','--inprivate','--disable-sync','--disable-features=msImplicitSignin','--disable-gpu','about:blank'],{stdio:'ignore'});
// o navegador fecha com o teste, também quando ele falha; e nenhum teste passa de quatro minutos
process.on('exit',()=>{try{execFileSync('taskkill',['/PID',''+e.pid,'/T','/F'],{stdio:'ignore'});}catch{} try{fs.rmSync(dir,{recursive:true,force:true});}catch{}});
export const limit=setTimeout(()=>{console.error('o teste passou de quatro minutos');process.exit(3);},240000).unref();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let t; for(let i=0;i<60;i++){ try{ t=(await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find(x=>x.type==='page'&&x.url==='about:blank'); if(t)break;}catch{} await sleep(200);}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r);
let id=0; const wait=new Map(); const errs=[], net=new Map(), failed=[];
ws.onmessage=m=>{const d=JSON.parse(m.data); if(d.id){wait.get(d.id)?.(d);wait.delete(d.id);return;}
 if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text);
 if(d.method==='Page.javascriptDialogOpening')cmd('Page.handleJavaScriptDialog',{accept:true});
 if(d.method==='Network.responseReceived'){const r=d.params.response; if(r.status>=400)failed.push(r.status+' '+r.url.replace(/^http:..[^/]*/,'').slice(0,140));}};
const cmd=(method,params={})=>new Promise(r=>{const i=++id;wait.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const lim=(p,ms=20000)=>Promise.race([p,new Promise(r=>setTimeout(()=>r({result:{result:{value:"ERRO tempo"}}}),ms))]);
const js=async(x)=>{const r=await lim(cmd("Runtime.evaluate",{expression:x,awaitPromise:true,returnByValue:true})); if(!r.result)return "ERRO "+JSON.stringify(r.error); if(r.result.exceptionDetails)return 'ERRO '+(r.result.exceptionDetails.exception?.description||''); return r.result.result.value;};
const shot=async n=>{const r=await cmd('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(`${LAB}/prints/${pre}-${n}.png`,Buffer.from(r.result.data,'base64'));};
const until=async(x,ms=15000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await js(x)===true)return Date.now()-t0;await sleep(50);}return -1;};
const type=async s=>{for(const c of s){ if(c==='\r'){await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});} else await cmd('Input.insertText',{text:c});}};
const key=async(k,code,vk,mod=0)=>{await cmd('Input.dispatchKeyEvent',{type:'rawKeyDown',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});};
fs.mkdirSync(LAB+'/prints',{recursive:true});
for(const m of ['Page.enable','Runtime.enable','Network.enable'])await cmd(m);
await cmd('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:W<500});
const t0=Date.now(); await cmd('Page.navigate',{url:await enter(port)});
export { cmd, js, shot, until, type, key, sleep, errs, failed, t0, W, port };
export const end=async()=>{ await Promise.race([cmd('Browser.close').catch(()=>0), sleep(3000)]); await sleep(500); try{e.kill();}catch{} for(let i=0;i<5;i++){try{fs.rmSync(dir,{recursive:true,force:true});break;}catch{await sleep(500);}} process.exit(0); };
