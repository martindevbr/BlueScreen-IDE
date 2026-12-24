// O Automator pela página: os dois nós que passam de uma execução para outra, uma execução e o Ajustar com IA. Mesmos
// argumentos do uso.mjs; os fluxos criados são apagados no fim. AGENTE=<falso.exe já com resposta-1.txt ao lado> liga a parte da IA.
import { js, shot, until, type, sleep, errs, failed, end } from './cdp.mjs';
const post=(r,b)=>js(`api(${JSON.stringify(r)},{},{method:'POST',body:${JSON.stringify(JSON.stringify(b))}}).catch(e=>({erro:e.message}))`);
const N=(id,type,params,x,y)=>({id,type,params,position:[x,y]}), E=(from,from_port,to)=>({from,from_port,to,to_port:'in'});
await until(`typeof S==='object' && S.started===true`); await sleep(1500);
const vigia=await post('automator/flows',{name:'Vigiar o site',active:false,nodes:[N('t','trigger.schedule',{mode:'interval',every_minutes:5},60,80),N('m','logic.changed',{value:'{{input.at}}',key:'',first:'yes'},300,80),N('s','util.text',{text:'mudou para {{input.now}}'},560,40)],edges:[E('t','out','m'),E('m','true','s')]});
const aviso=await post('automator/flows',{name:'Avisos de falha',active:true,nodes:[N('f','trigger.failure',{flow:'',which:'auto',repeat:'first'},60,80),N('n','util.text',{text:'{{input.flow}} falhou {{input.times}}x: {{input.error}}'},320,80)],edges:[E('f','out','n')]});
console.log('salvos', vigia.id?.length, aviso.id?.length, vigia.erro||'', aviso.erro||'');
const open=async(name)=>{ await js(`(()=>{const x=[...document.querySelectorAll('.am-side *')].find(e=>e.children.length===0&&e.textContent.trim()===${JSON.stringify(name)}); (x?.closest('button,[role=button],.am-flow')||x)?.click(); return !!x})()`); await sleep(1200); };
const node=async(id)=>{ await js(`(()=>{const e=document.querySelector('.am-node[data-id="${id}"]'); if(!e) return false; const r=e.getBoundingClientRect(), o={bubbles:true,clientX:r.x+40,clientY:r.y+14,button:0,pointerId:1,isPrimary:true}; const h=document.elementFromPoint(o.clientX,o.clientY)||e; h.dispatchEvent(new PointerEvent('pointerdown',o)); h.dispatchEvent(new PointerEvent('pointerup',o)); h.dispatchEvent(new MouseEvent('click',o)); return true})()`); await sleep(700); };
const wide=()=>js(`(()=>{const w=document.documentElement; return [...document.querySelectorAll('.am-insp *, .am-node *')].filter(e=>e.offsetParent && e.getBoundingClientRect().right>w.clientWidth+1).length + (w.scrollWidth>w.clientWidth?100:0)})()`);
await js(`BS.pages?.open('automator')`); await js(`document.querySelector('[data-tool="automator"],[data-page="automator"]')?.click()`); await sleep(2000);
await open('Vigiar o site'); await node('m'); await shot('a1-mudou'); console.log('passa da borda', await wide(), '| nó', await js(`document.querySelector('.am-node[data-id="m"]')?.innerText`));
await post('automator/run',{flow_id:vigia.id}); await sleep(2500); await shot('a2-rodou');
await open('Avisos de falha'); await node('f'); await shot('a3-falha'); console.log('passa da borda', await wide(), '| nó', await js(`document.querySelector('.am-node[data-id="f"]')?.innerText`));
await post('automator/run',{flow_id:aviso.id}); await sleep(2500);
console.log('resultado', JSON.stringify((await js(`api('automator/runs',{flow:${JSON.stringify(aviso.id)},limit:1})`))[0]?.nodes?.map(n=>n.output)));
if(process.env.AGENTE){
 const cli=await post('agents/clis',{cli:{name:'Falso da página',kind:'claude',program:process.env.AGENTE}}); await js('location.reload()'); await sleep(4000); await js(`BS.pages?.open('automator')`); await sleep(1500); await open('Avisos de falha');
 await js(`document.querySelector('[data-a="aiedit"]')?.click()`); await sleep(900);
 await js(`(()=>{const s=[...document.querySelectorAll('.dlg select, .modal select, dialog select')].find(s=>[...s.options].some(o=>o.value===${JSON.stringify(cli.id)})); if(s){s.value=${JSON.stringify(cli.id)}; s.dispatchEvent(new Event('change',{bubbles:true}))} return !!s})()`);
 await js(`document.querySelector('.dlg textarea, dialog textarea, .modal textarea')?.focus()`); await type('acrescente um resultado no fim'); await shot('a4-pedido');
 await js(`[...document.querySelectorAll('.dlg button, dialog button, .modal button')].find(b=>/Ajustar|Alterar|Pedir|Gerar/.test(b.textContent)&&!b.disabled)?.click()`); await sleep(4000); await shot('a5-resposta');
 await post('agents/clis',{action:'delete',id:cli.id});
}
for(const f of [vigia,aviso]) await post('automator/flows',{action:'delete',id:f.id});
console.log('erros', errs, 'falhas', [...new Set(failed)]); await end();
