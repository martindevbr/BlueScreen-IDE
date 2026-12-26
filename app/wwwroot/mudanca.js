'use strict';
// ===== A mudança: trazer o que estava no BlueScreen antigo =====
// O núcleo (mudanca/) lê a pasta do antigo e copia; aqui se escolhe o quê, se vê o que veio e o que não veio, e entra o
// que só a página guarda: projetos recentes, tema, teclas. Nada muda no antigo, e dá para repetir quando quiser.
(function (bs) {
// Numa janela que nunca abriu antes (rcRecall marca), o que há na memória são os valores de fábrica: valem os do antigo.
const FRESH = 'bs.mudanca.nova';
const MV = { page: null, busy: false };
const ARROW = svg('<path d="M4 7h9M4 12h6M4 17h9"/><path d="M14 12h7M18 8.5l3.5 3.5-3.5 3.5"/>');
const when = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const JOIN = ['bs.recents', 'bs.pinned'];

const rowHtml = (x, done) => `<label class="mv-row" data-key="${esc(x.key)}"><input type="checkbox" ${x.why ? 'disabled' : done ? '' : 'checked'}>
  <span class="mv-t"><b>${esc(x.title)}</b><small>${esc(x.why || x.what)}</small></span>
  <span class="mv-n">${esc(x.there)}${done ? `<small>trouxe em ${esc(when(done.at))}</small>` : ''}</span><div class="mv-r" hidden></div></label>`;

async function open(first) {
  let st; try { st = await api('mudanca', {}, { quiet: true }); } catch (e) { return toast(e.message, 'err'); }
  const done = st.done || {};
  dialog('mvDlg', dlgHead(ARROW, st.gone ? 'Trazer os seus dados' : 'Trazer do BlueScreen antigo', st.gone ? `Esta é a versão nova do BlueScreen. Ela copia de <code>${esc(st.from)}</code>, sem mudar nada lá.` : `Copia de <code>${esc(st.from)}</code>. O antigo continua como está.`)
    + `<div class="mv-open" ${st.open ? '' : 'hidden'}><div><b>O BlueScreen antigo está aberto.</b> O que ele grava agora pode vir pela metade. Saia dele pelo ícone ao lado do relógio.</div><button type="button" class="chip" data-again>Já saí</button></div>`
    + (st.items.length ? `<div class="mv-list">${st.items.map(x => rowHtml(x, done[x.key])).join('')}</div>` : '<p>Não há nada para trazer.</p>')
    + `<p class="mv-wake" ${st.asleep ? '' : 'hidden'}><span></span><button type="button" class="chip" data-wake>Ligar agora</button></p>
    <div class="actions"><span class="mv-pace"></span><button class="chip" data-stop hidden>Cancelar</button><button class="chip" data-no>${first ? 'Agora não' : 'Fechar'}</button><button class="chip primary" data-go ${st.items.length ? '' : 'disabled'}>Trazer</button></div>`, (el) => {
    asleep(el, st.asleep);
    el.querySelector('[data-no]').onclick = () => { el.hidden = true; if (first && !Object.keys(done).length) apiPost('mudanca', { refuse: true }).catch(() => {}); };
    const go = el.querySelector('[data-go]'), sync = () => { if (!go.dataset.end) go.disabled = MV.busy || !el.querySelector('.mv-row input:checked'); };
    el.querySelectorAll('.mv-row input').forEach(i => { i.onchange = sync; }); sync();
    const shut = (on) => { MV.open = on; el.querySelector('.mv-open').hidden = !on; if (!go.dataset.end) go.textContent = on ? 'Trazer mesmo assim' : 'Trazer'; };
    shut(st.open);
    el.querySelector('[data-again]').onclick = async () => { try { const now = await api('mudanca', {}, { quiet: true }); shut(now.open); if (now.open) toast('Ele ainda está aberto.', 'err'); } catch (e) { toastError(e); } };
    el.querySelector('[data-stop]').onclick = (e) => { e.target.disabled = true; MV.stop = true; apiPost('mudanca', { stop: true }).catch(toastError); };
    go.onclick = () => go.dataset.end ? finish() : bring(el, go);
    el.querySelector('[data-wake]').onclick = async (e) => {
      e.target.disabled = true;
      try { const r = await apiPost('mudanca', { wake: true }); asleep(el, 0); toast(`${plural(r.woke, 'fluxo ligado', 'fluxos ligados')}.`, 'ok'); } catch (x) { e.target.disabled = false; toastError(x); }
    };
  });
}
function asleep(el, n) {
  const p = el.querySelector('.mv-wake'); p.hidden = !n;
  p.firstElementChild.textContent = `${plural(n, 'fluxo que estava ligado espera', 'fluxos que estavam ligados esperam')} desligado${n === 1 ? '' : 's'}, para não rodar nos dois. Ligue quando fechar o antigo de vez.`;
}

async function bring(el, go) {
  const no = el.querySelector('[data-no]'), x = el.querySelector('.dlg-x');
  const stop = el.querySelector('[data-stop]'), pace = el.querySelector('.mv-pace');
  el.querySelector('.mv-open').hidden = true; MV.stop = stop.disabled = stop.hidden = false; no.hidden = true;
  const poll = setInterval(async () => { try { const p = await api('mudanca', { progress: 1 }, { quiet: true }); pace.textContent = p.total ? p.text : ''; } catch {} }, 500);
  MV.busy = go.disabled = no.disabled = x.disabled = true; go.textContent = 'Trazendo…';
  const rows = [...el.querySelectorAll('.mv-row')].filter(r => r.querySelector('input').checked);
  el.querySelectorAll('.mv-row input').forEach(i => { i.disabled = true; });
  for (const r of rows) {
    if (MV.stop) { say(r, 'none', '<b>Cancelado.</b>'); continue; }
    r.classList.add('on'); r.scrollIntoView({ block: 'nearest' });
    try { const b = await apiPost('mudanca', { bring: r.dataset.key, anyway: MV.open }, {}, { quiet: true }); if (r.dataset.key === 'page') { MV.page = b.page; b.list = pageList(b.page); } tell(r, b.list); }
    catch (e) { say(r, 'err', `<b>Não veio.</b> ${esc(e.message)}`); }
    r.classList.remove('on');
  }
  try { asleep(el, (await api('mudanca', {}, { quiet: true })).asleep); } catch {}
  clearInterval(poll); pace.textContent = ''; stop.hidden = true;
  MV.busy = false; go.disabled = no.disabled = x.disabled = false;
  go.dataset.end = 1; go.textContent = 'Recarregar a janela';
}
function say(r, kind, html) { const o = r.querySelector('.mv-r'); o.className = 'mv-r ' + kind; o.innerHTML = html; o.hidden = false; r.querySelector('.mv-n').hidden = true; }
// o que veio em uma linha; o que não veio, e o que veio com um recado, um por um
function tell(r, list) {
  const came = list.filter(m => m.done), not = list.filter(m => !m.done), notes = [...not, ...came.filter(m => m.why)];
  say(r, not.length && !came.length ? 'none' : 'ok', `<b>${came.length ? `${plural(came.length, 'veio', 'vieram')}` : 'Nada novo'}${not.length && came.length ? `, ${plural(not.length, 'não veio', 'não vieram')}` : ''}</b>`
    + (notes.length ? `<details ${notes.length < 5 ? 'open' : ''}><summary>${came.length && !not.length ? 'recados' : 'por quê'}</summary><ul>${notes.map(m => `<li><b>${esc(m.name)}</b>: ${esc(m.why)}</li>`).join('')}</ul></details>` : ''));
}

// ----- a memória da página -----
const mine = (k) => sessionStorage.getItem(FRESH) ? null : localStorage.getItem(k);
const NAMES = { 'bs.recents': 'projetos recentes', 'bs.pinned': 'projetos fixados', 'bs.root': 'pasta de projetos' };
const pageList = (page) => Object.keys(page).map(k => ({ name: NAMES[k] || k.slice(3), done: JOIN.includes(k) || mine(k) == null, why: JOIN.includes(k) || mine(k) == null ? '' : 'já escolhido aqui; ficou o daqui' }));
function finish() {
  for (const [k, v] of Object.entries(MV.page || {})) {
    let a = mine(k), b = v;
    if (a != null && JOIN.includes(k)) try { const l = JSON.parse(a); b = JSON.stringify([...l, ...JSON.parse(v).filter(p => !l.includes(p))]); a = null; } catch {}
    if (a == null) try { localStorage.setItem(k, b); } catch {}
  }
  sessionStorage.removeItem(FRESH);
  location.reload();
}

if (!S.remote && !DOC && !STUDIO) {
  bs.actions.add({ label: 'Trazer do BlueScreen antigo', icon: ARROW, run: () => open(false) });
  bs.hooks.on('app:started', async () => { try { if (!netAway && !S.remote && (await api('mudanca', { offer: 1 }, { quiet: true })).offer) open(true); } catch {} });
}
bs.mudanca = { open: () => open(false) };
})(window.BS);
