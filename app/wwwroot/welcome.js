'use strict';
// ===== A tela de boas-vindas (sem projeto aberto). =====
// Sem projeto, a IDE some e fica só esta tela; na janela do aplicativo ela também encolhe e vai para o centro.
// O trabalho dela é levar de volta ao código: o último projeto vem em destaque, com o estado dele e as ações
// mais comuns; a lista embaixo filtra enquanto você digita (sem clicar na busca), fixa projetos e tira dos recentes.
const WEL = { sel: 0, items: [], view: store.get('welView', 'recent') };
if (window.BS_WELCOME) document.body.classList.add('welcome');

function welcomeMode(on) {
  on = !!on;
  const was = document.body.classList.contains('welcome');
  document.body.classList.toggle('welcome', on);
  desktop({ type: 'welcome', on });
  if (on) { renderHome(); if (!was) setTimeout(() => $('#welList')?.focus(), 30); }
}
const welColor = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${h % 360} 48% 44%)`; };
const welInitials = (n) => { const w = n.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s\-_.]+/).filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0] || '')[1] || '')).toUpperCase(); };
const welPinned = () => store.get('pinned', []);
function welPin(p) { const l = welPinned(); store.set('pinned', l.includes(p.path) ? l.filter(x => x !== p.path) : [p.path, ...l]); renderHome(); }
const welKnown = (path) => S.projects.find(x => x.path === path) || S.outside.get(path);
const welChanges = (p) => (p.summary && p.summary.dirty) || 0;
const welPlural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
async function welOpenWith(p, then) { await openProject(p.path); if (S.project && S.project.path === p.path) then(); }
function renderHome() {
  const el = $('#welList'); if (!el) return;
  $('#welVer').textContent = BS.version || '';
  $('#welRootPath').textContent = S.root || 'nenhuma'; $('#welRootPath').title = S.root || '';
  $('#welNew').hidden = !!S.remote;
  { const apps = studioItems(); $('#welApps').innerHTML = apps.slice(0, 5).map(a => `<i data-app="${esc(a.id)}" style="--hue:${a.hue}" title="Abrir direto: ${esc(a.title)}">${a.icon || ''}</i>`).join('') + (apps.length > 5 ? `<i class="more">+${apps.length - 5}</i>` : ''); }
  const rec = store.get('recents', []); const pins = welPinned();
  const all = [...recentProjects(), ...S.projects.filter(p => !rec.includes(p.path))];
  const last = recentProjects()[0] || null;
  renderResume(last, all.length);
  // filtros: contagens sempre do conjunto inteiro, para saber o que tem em cada um antes de trocar
  const sets = { recent: recentProjects(), all, dirty: all.filter(welChanges) };
  // sem recentes ainda, a aba Recentes mostra todos (sem trocar a escolha guardada)
  const view = WEL.view === 'recent' && !sets.recent.length ? 'all' : WEL.view;
  $('#welSeg').innerHTML = [['recent', 'Recentes'], ['all', 'Todos'], ['dirty', 'Com alterações']].map(([k, t]) => `<button role="tab" data-v="${k}" class="${view === k ? 'on' : ''}" aria-selected="${view === k}">${t}<span>${sets[k].length}</span></button>`).join('');
  $('#welSeg').querySelectorAll('button').forEach(b => b.onclick = () => { WEL.view = b.dataset.v; store.set('welView', WEL.view); WEL.sel = 0; renderHome(); $('#welList').focus(); });
  const q = $('#welQ').value.trim().toLowerCase();
  const match = (p) => !q || (p.name + ' ' + p.path + ' ' + ((p.summary && p.summary.branch) || '')).toLowerCase().includes(q);
  let list = (q ? all : sets[view]).filter(match);
  // fixados sempre no topo da lista
  list = [...list.filter(p => pins.includes(p.path)).sort((a, b) => pins.indexOf(a.path) - pins.indexOf(b.path)), ...list.filter(p => !pins.includes(p.path))];
  WEL.items = list; WEL.sel = Math.min(WEL.sel, Math.max(0, list.length - 1));
  el.innerHTML = list.map((p, k) => {
    const s = p.summary; const l = s && s.last; const n = welChanges(p); const pin = pins.includes(p.path);
    return `<div class="wel-row${k === WEL.sel ? ' sel' : ''}" role="option" aria-selected="${k === WEL.sel}" data-k="${k}" title="${esc(p.path)}">
      <span class="av" style="background:${welColor(p.name)}">${esc(welInitials(p.name))}</span>
      <div class="tx"><b>${esc(p.name)}${pin ? '<svg class="pinned" viewBox="0 0 24 24" aria-label="fixado"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg>' : ''}</b><span class="pa">${esc(p.path)}</span></div>
      <div class="wm">${s && s.branch ? `<code class="br">${esc(s.branch)}</code>` : p.vcs ? `<span class="pill ${p.vcs}">${p.vcs}</span>` : '<span class="novcs">sem Git/SVN</span>'}${n ? `<span class="dirty">${welPlural(n, 'alteração', 'alterações')}</span>` : ''}<span class="wh">${l ? esc(l.when) : esc(ago(p.mtime))}</span></div>
      <div class="wa">
        <button class="icon-btn" data-a="pin" title="${pin ? 'Desafixar' : 'Fixar no topo'}"><svg class="i" viewBox="0 0 24 24"${pin ? ' style="fill:currentColor"' : ''}><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z"/></svg></button>
        <button class="icon-btn" data-a="term" title="Abrir com terminal"><svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/></svg></button>
        ${rec.includes(p.path) ? `<button class="icon-btn" data-a="forget" title="Tirar dos recentes">${I.x}</button>` : ''}
      </div></div>`;
  }).join('') || (q ? `<div class="wel-empty">Nenhum projeto com “${esc(q)}”. <a id="welClear">Limpar o filtro</a></div>`
    : view === 'dirty' ? '<div class="wel-empty">Nenhum projeto com alterações locais.</div>'
    : all.length ? '' : '<div class="wel-empty">A pasta de projetos está vazia.</div>');
  $('#welClear')?.addEventListener('click', () => { $('#welQ').value = ''; renderHome(); $('#welList').focus(); });
  el.querySelectorAll('.wel-row').forEach(r => {
    const p = WEL.items[+r.dataset.k];
    r.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'pin') return welPin(p);
      if (a === 'forget') { forgetProject(p.path); return renderHome(); }
      if (a === 'term') return welOpenWith(p, () => BS.terminal && BS.terminal.open());
      openProject(p.path);
    };
    r.oncontextmenu = (e) => projectMenu(e, p);
  });
}
// destaque: o último projeto, com o que mudou desde que você saiu
function renderResume(p, total) {
  const box = $('#welResume');
  if (!p) {
    box.classList.add('first');
    box.innerHTML = `<div class="rs-main"><h1>${total ? 'Escolha um projeto para começar' : 'Nenhum projeto ainda'}</h1>
      <p>${total ? 'Os projetos que você abrir aparecem aqui, prontos para continuar.' : 'Crie um projeto novo ou abra uma pasta que já existe no computador.'}</p></div>
      <div class="rs-act">${S.remote ? '' : '<button class="rs-btn primary" data-r="new">Novo projeto</button>'}<button class="rs-btn" data-r="open">Abrir pasta</button></div>`;
  } else {
    box.classList.remove('first');
    const s = p.summary; const l = s && s.last; const n = welChanges(p);
    box.innerHTML = `<div class="rs-main"><span class="rs-k">Continuar de onde parou</span>
      <h1 title="${esc(p.path)}">${esc(p.name)}</h1>
      <div class="rs-meta">${s && s.branch ? `<span class="rs-br"><svg class="i" viewBox="0 0 24 24"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-6 3-12 7"/></svg><code>${esc(s.branch)}</code></span>` : ''}
        ${n ? `<span class="rs-dirty">${welPlural(n, 'alteração não commitada', 'alterações não commitadas')}</span>` : s ? '<span>nada pendente</span>' : ''}</div>
      ${l ? `<p class="rs-last"><span class="rs-subj">${esc(l.subject)}</span><span class="rs-by">${esc(l.author)}, ${esc(l.when)}</span></p>` : `<p class="rs-last"><span class="rs-by">${esc(p.path)}</span></p>`}</div>
      <div class="rs-act"><button class="rs-btn primary" data-r="go">Abrir</button><button class="rs-btn" data-r="term">Abrir com terminal</button>${n ? '<button class="rs-btn" data-r="chg">Ver alterações</button>' : ''}</div>`;
  }
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    const r = b.dataset.r;
    if (r === 'new') newProjectDialog(); else if (r === 'open') openProjectDialog();
    else if (r === 'go') openProject(p.path);
    else if (r === 'term') welOpenWith(p, () => BS.terminal && BS.terminal.open());
    else if (r === 'chg') welOpenWith(p, () => setTool('changes'));
  });
}
function welMove(d) {
  if (!WEL.items.length) return;
  WEL.sel = Math.max(0, Math.min(WEL.items.length - 1, WEL.sel + d));
  $('#welList').querySelectorAll('.wel-row').forEach(r => { const on = +r.dataset.k === WEL.sel; r.classList.toggle('sel', on); r.setAttribute('aria-selected', on); });
  $('#welList .wel-row.sel')?.scrollIntoView({ block: 'nearest' });
}
$('#welQ').oninput = () => { WEL.sel = 0; renderHome(); };
// teclado: setas e Enter na lista; qualquer letra digitada vai para o filtro, Esc limpa
$('#wel').addEventListener('keydown', (e) => {
  if (!document.body.classList.contains('welcome') || e.target.closest('.dlg, #ctx')) return;
  const inQ = e.target === $('#welQ');
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); welMove(e.key === 'ArrowDown' ? 1 : -1); return; }
  if (e.key === 'Enter' && (inQ || e.target === $('#welList'))) { const p = WEL.items[WEL.sel]; if (p) openProject(p.path); return; }
  if (e.key === 'Escape' && $('#welQ').value) { e.stopPropagation(); $('#welQ').value = ''; renderHome(); $('#welList').focus(); return; }
  if (!inQ && e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.closest('input, textarea')) { $('#welQ').focus(); }
});
// clicar num ícone do cartão abre o Estúdio direto naquele plugin
$('#welBare').onclick = (e) => enterBare(e.target.closest('[data-app]')?.dataset.app);
$('#welNew').onclick = () => newProjectDialog();
$('#welOpen').onclick = () => openProjectDialog();
$('#welTheme').onclick = () => BS.appearance && BS.appearance.toggle();
$('#welLook').onclick = () => BS.settings && BS.settings.open('aparencia');
const welRoot = () => dialog('rootDlg', `<div class="dlg-hd"><span class="dlg-ic">${I.open}</span><div><h3>Pasta de projetos</h3><p>Cada pasta dentro dela aparece na lista de projetos.</p></div></div>
    <label class="fld">Pasta<span class="line"><input id="rdIn" spellcheck="false" autocomplete="off" value="${esc(S.root || '')}">${S.remote ? '' : '<button class="chip" id="rdPick" type="button">Procurar…</button>'}</span></label>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" id="rdOk">Usar esta pasta</button></div>`, (el) => {
  const go = async () => { const v = $('#rdIn').value.trim(); if (!v) return; el.hidden = true; S.root = v; await loadProjects(); };
  $('#rdOk').onclick = go; $('#rdIn').onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('#rdIn').focus();
  $('#rdPick')?.addEventListener('click', async () => { try { const r = await api('project/pick', { start: $('#rdIn').value.trim(), title: 'Pasta de projetos' }, { method: 'POST' }); if (r.path) $('#rdIn').value = r.path; } catch (e) { toast(e.message); } });
});
$('#welRoot').onclick = welRoot; $('#welRoot').onkeydown = (e) => { if (e.key === 'Enter') welRoot(); };
if (window.BS_DESKTOP) {
  $('#welCtl').hidden = false;
  $('#welCtl').querySelectorAll('button').forEach(b => b.onclick = () => desktop({ type: b.dataset.w }));
  // a barra de cima arrasta a janela
  $('#wel').querySelector('.wel-top').addEventListener('mousedown', (e) => { if (e.button === 0 && e.detail === 1 && !e.target.closest('button')) desktop({ type: 'drag' }); });
}
