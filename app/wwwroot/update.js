/* BlueScreen: atualização (app/lychee/atualizar; de quem compila, app/lychee/origem). Alguns segundos depois de abrir, pergunta ao núcleo se há versão nova
   publicada; havendo, aparece o selo no topo. O diálogo mostra o que mudou e o tamanho. O núcleo baixa, confere a
   assinatura e deixa pronta; o andamento vem de update/status. "Pular esta versão" esconde o selo até a próxima. */
(function (bs) {
const { $, esc, store, toast } = bs;
const post = (p) => bs.api(p, {}, { method: 'POST', headers: { 'X-BlueScreen': 'ui' } });
const IC = {
  up: I.up,
  ok: I.lint,
  x: I.x,
  commit: svg('<circle cx="12" cy="12" r="3.2"/><path d="M3 12h5.8M15.2 12H21"/>'),
  bolt: svg('M13 2 4 14h7l-1 8 9-12h-7z'),
};
const U = { info: null, poll: null };

// selo no topo, ao lado da engrenagem
const pill = document.createElement('button');
pill.id = 'updPill'; pill.className = 'chip'; pill.hidden = true;
pill.innerHTML = `<span class="up-dot"></span>${IC.up}<span class="up-txt">Atualização</span>`;
$('#btnSettings').before(pill);
pill.onclick = () => openDialog();

const back = document.createElement('div');
back.id = 'updBack'; back.hidden = true;
back.innerHTML = '<section id="upd" role="dialog" aria-modal="true" aria-label="Atualizar o BlueScreen"></section>';
document.body.appendChild(back);
const box = back.firstElementChild;
back.addEventListener('mousedown', (e) => { if (e.target === back && !U.poll) close(); });
bs.hooks.on('escape', () => { if (!back.hidden && !U.poll) close(); });

async function check(fresh, quiet = true) {
  try {
    const i = await bs.api('update/check', { fresh: fresh ? '1' : null });
    U.info = i;
    const has = i.available && i.behind > 0;
    const skipped = has && store.get('updSkip', '') === i.remoteHead;
    pill.hidden = !has || skipped;
    if (has && !skipped) {
      pill.querySelector('.up-txt').textContent = i.remoteVersion && i.remoteVersion !== i.version ? 'v' + i.remoteVersion : `${i.behind} ${i.behind > 1 ? 'novidades' : 'novidade'}`;
      pill.classList.remove('up-enter'); void pill.offsetWidth; pill.classList.add('up-enter');
      if (!quiet) openDialog();
    } else if (!quiet) toast(i.available ? (i.offline ? 'Sem conexão com o repositório remoto.' : 'O BlueScreen está atualizado.') : i.reason);
  } catch (e) { if (!quiet) toast('Atualização: ' + e.message); }
}

function close() { box.classList.add('out'); setTimeout(() => { back.hidden = true; box.classList.remove('out'); }, 180); }
function openDialog() {
  const i = U.info; if (!i || !i.available) return;
  const src = i.mode === 'source';
  const mb = (n) => (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const ver = i.remoteVersion && i.remoteVersion !== i.version ? `<span class="v-old">v${esc(i.version)}</span><span class="v-arrow">→</span><span class="v-new">v${esc(i.remoteVersion)}</span>` : `<span class="v-new">${i.behind} ${i.behind > 1 ? 'alterações novas' : 'alteração nova'}</span>`;
  box.innerHTML = `
    <header class="up-hero"><div class="up-glow"></div><span class="up-mark">;)</span>
      <div class="up-badge">${IC.up}</div>
      <div class="up-h"><small>Nova versão do BlueScreen</small><div class="up-ver">${ver}</div>
      <div class="up-meta">${esc(i.upstream)}${i.size ? ' · ' + mb(i.size) : ''}${src ? ` · ${i.files} arquivo${i.files === 1 ? '' : 's'}` : ''}</div></div>
      <button class="icon-btn up-x" title="Fechar">${IC.x}</button></header>
    <div class="up-kind quick">${IC.bolt}<div><b>${src ? 'Compila e reinicia' : 'Baixa e reinicia'}</b>
      <span>${src ? 'O repositório avança (git pull) e o BlueScreen é compilado neste PC.' : 'A assinatura do pacote é conferida antes de trocar os arquivos.'} Seus arquivos abertos são salvos antes de reiniciar.</span></div></div>
    ${i.dirty ? '<div class="up-warn">O repositório tem alterações locais: elas são guardadas e reaplicadas depois do git pull.</div>' : ''}
    ${i.ahead ? `<div class="up-warn">O branch local tem ${i.ahead} commit${i.ahead === 1 ? '' : 's'} que o remoto não tem: se os dois lados andaram, o git pull não avança.</div>` : ''}
    <div class="up-log-h">O que mudou</div>
    <ol class="up-log">${(i.commits || []).map((c, k) => `<li style="--i:${Math.min(k, 14)}">${IC.commit}<div><span class="s">${esc(c.subject)}</span><span class="m">${[c.author, c.when].filter(Boolean).map(esc).join(' · ')}${c.author || c.when ? ' · ' : ''}${c.hash ? `<code>${esc(c.hash)}</code>` : ''}</span></div></li>`).join('')}</ol>
    <footer><button class="up-link up-skip">Pular esta versão</button><span class="spacer"></span>
      <button class="chip up-later">Agora não</button><button class="chip primary up-go">${IC.up}<span>Atualizar</span></button></footer>`;
  back.hidden = false;
  box.querySelector('.up-x').onclick = box.querySelector('.up-later').onclick = close;
  box.querySelector('.up-skip').onclick = () => { store.set('updSkip', i.remoteHead); pill.hidden = true; close(); };
  box.querySelector('.up-go').onclick = start;
}

async function start() {
  try { await post('update/apply'); } catch (e) { toast('Atualização: ' + e.message); return; }
  box.innerHTML = `
    <header class="up-hero slim"><div class="up-glow"></div><div class="up-badge spin">${IC.up}</div>
      <div class="up-h"><small id="upSub">Atualizando o BlueScreen</small><div class="up-ver"><span class="v-new" id="upPct">0%</span></div></div>
      <span class="up-time" id="upTime">00:00</span></header>
    <div class="up-bar"><i id="upBar"></i></div>
    <ol class="up-steps" id="upSteps"></ol>
    <div class="up-line" id="upLine"></div>
    <pre class="up-tail" id="upTail" hidden></pre>
    <footer id="upFoot"><button class="up-link" id="upMore">Ver detalhes</button><span class="spacer"></span></footer>`;
  $('#upMore').onclick = () => { const t = $('#upTail'); t.hidden = !t.hidden; $('#upMore').textContent = t.hidden ? 'Ver detalhes' : 'Esconder detalhes'; };
  U.shown = 0;
  U.poll = setInterval(tick, 400); tick();
}
async function tick() {
  let s; try { s = await bs.api('update/status'); } catch { return; }
  const steps = $('#upSteps'); if (!steps) return;
  const cur = s.done ? s.steps.length : s.step;
  // só redesenha quando a etapa muda (senão a animação do check recomeça a cada consulta)
  const key = cur + '|' + !!s.error;
  if (steps.dataset.k !== key) {
    steps.dataset.k = key;
    steps.innerHTML = s.steps.map((t, k) => `<li class="${s.error && k === cur ? 'bad' : k < cur ? 'ok' : k === cur ? 'run' : ''}"><span class="st">${k < cur ? IC.ok : s.error && k === cur ? IC.x : ''}</span>${esc(t)}</li>`).join('');
  }
  $('#upBar').style.width = (s.progress * 100).toFixed(1) + '%'; $('#upPct').textContent = Math.floor(s.progress * 100) + '%';
  $('#upTime').textContent = String(Math.floor(s.elapsed / 60)).padStart(2, '0') + ':' + String(s.elapsed % 60).padStart(2, '0');
  $('#upLine').textContent = s.line || '';
  const tail = $('#upTail'); tail.textContent = (s.tail || []).join('\n'); if (!tail.hidden) tail.scrollTop = tail.scrollHeight;
  if (s.error) { clearInterval(U.poll); U.poll = null; failed(s); }
  else if (s.done) { clearInterval(U.poll); U.poll = null; finished(); }
}
function failed(s) {
  box.classList.add('err'); $('#upSub').textContent = 'A atualização não terminou';
  box.querySelector('.up-badge').classList.remove('spin'); box.querySelector('.up-badge').innerHTML = IC.x;
  $('#upLine').textContent = s.error; $('#upLine').classList.add('bad');
  $('#upTail').hidden = false; $('#upMore').textContent = 'Esconder detalhes';
  $('#upFoot').insertAdjacentHTML('beforeend', '<button class="chip up-close">Fechar</button>');
  box.querySelector('.up-close').onclick = () => { box.classList.remove('err'); close(); };
}
function finished() {
  box.classList.add('done'); const badge = box.querySelector('.up-badge'); badge.classList.remove('spin'); badge.innerHTML = IC.ok;
  pill.hidden = true;
  $('#upSub').textContent = 'Versão nova pronta';
  const dirty = (bs.S.tabs || []).filter(t => t.dirty).length;
  $('#upLine').textContent = dirty ? `${dirty} arquivo(s) sem salvar serão salvos antes de reiniciar.` : 'Reinicie para usar a versão nova.';
  $('#upFoot').insertAdjacentHTML('beforeend', '<button class="chip up-later">Depois</button><button class="chip primary up-restart">Reiniciar agora</button>');
  box.querySelector('.up-later').onclick = () => { close(); toast('A versão nova entra no próximo início do BlueScreen.'); };
  box.querySelector('.up-restart').onclick = restart;
}
async function restart() {
  try { if (bs.saveAll) await bs.saveAll(); } catch {}
  if ((bs.S.tabs || []).some(t => t.dirty)) { toast('Alguns arquivos não foram salvos. Salve-os e tente de novo.'); return; }
  box.innerHTML = `<div class="up-bye"><div class="up-badge spin">${IC.up}</div><b>Reiniciando…</b><span>A versão nova abre em instantes.</span></div>`;
  try { await post('update/restart'); } catch (e) { toast('Reiniciar: ' + e.message); }
}

bs.actions.add({ label: 'Procurar atualizações do BlueScreen', icon: IC.up, run: () => check(true, false) });
// quem deixa a IDE aberta o dia todo também recebe: pergunta de novo a cada 30 min e ao voltar para a janela
// (no máximo a cada 15 min; o núcleo guarda a resposta por 10 min e o GitHub limita as consultas)
if (!bs.doc) {
  let last = Date.now(); // a janela ganha o foco ao abrir, antes de a página começar: a primeira pergunta é a dos 6 s
  const again = (ms) => { if (U.poll || Date.now() - last < ms) return; last = Date.now(); check(true); };
  setTimeout(() => { last = Date.now(); check(false); }, 6000);
  setInterval(() => again(25 * 60e3), 30 * 60e3);
  addEventListener('focus', () => again(15 * 60e3));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(15 * 60e3); });
}
bs.update = { check, open: openDialog };
})(window.BS);
