'use strict';
// ===== Estúdio: a janela só com os plugins, e a conversa entre ela e a IDE. =====
// Janela do Estúdio (BlueScreen.exe --studio, ou /?studio=1 no navegador): só os plugins, sem a IDE em volta.
// Não há projeto, busca, Git, Build nem terminal: a barra da esquerda fica com as telas dos plugins, o Cofre e Plugins.
function studioMode() {
  document.body.classList.add('studio-mode');
  S.showProjects = false; S.tool = null;
  // o início cobre a área toda (abas inclusive): quem está num plugin volta para ele pelo cartão, que fica marcado "aberto"
  $('#editor').appendChild($('#bare'));
  $('#projChip').insertAdjacentHTML('afterend', `<button class="sd-home" id="sdHome" title="Voltar para o início do Estúdio (Alt+Home)"><svg class="i back" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><b>Estúdio</b></button><span class="sd-crumb" id="sdCrumb"></span>`);
  $('#sdHome').onclick = () => studioHome();
  document.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'Home') { e.preventDefault(); studioHome(); } });
  renderStrip();
  $('#app').classList.add('no-tool');
  welcomeMode(false); btnState(); renderTool(); renderDashboard(); syncUnsaved();
  window.BS_DOC_CLOSE = () => S.tabs.some(losesWork) ? askClose(S.tabs.slice()) : desktop({ type: 'close' });
  // a IDE pediu o Estúdio de novo com esta janela já aberta: ela vem para a frente
  let seen = null;
  let lost = 0;
  setInterval(async () => {
    try {
      // conta à IDE se há trabalho não salvo aqui (ela não deixa o BlueScreen sair por cima disso)
      const r = await api('studio', { dirty: S.tabs.some(losesWork) ? 1 : 0 }, { quiet: true });
      lost = 0;
      if (seen != null && r.focus !== seen) desktop({ type: 'focus' });
      seen = r.focus;
      if (r.app) studioOpen(r.app);
      // a IDE abriu o projeto pedido daqui: o Estúdio sai de cena, e a tela passa a ser a da IDE
      if (r.close) window.BS_DOC_CLOSE();
    } catch {
      // o BlueScreen fechou (ou caiu): esta janela não tem mais com quem falar, então fecha também
      if (++lost >= 3) desktop({ type: 'quit' });
    }
  }, 2000);
  // /?studio=automator: já abre naquele plugin
  const first = new URLSearchParams(location.search).get('studio');
  if (first && first !== '1') studioOpen(first);
}
const SD_HOME = '<svg class="i" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7M6 10v9h4v-5h4v5h4v-9"/></svg>';
/** Volta para o início do Estúdio. O que está aberto continua aberto, só sai da frente. */
function studioHome() { SD.home = true; renderBare(); }
/** Abre um plugin do Estúdio pelo id (tela, janela ou painel). Se a tela dele já está aberta, só volta para ela. */
function studioOpen(id) {
  const it = studioItems().find(x => x.id === id), t = BS.tools.get(id);
  if (it && it.big) {
    SD.home = false;
    if (t && BS.pages.isActive(t.page)) { $('#app').classList.remove('no-tool'); S.tool = id; btnState(); renderTool(); } else it.go();
  } else if (it) it.go();
  else if (t) setTool(id);
  renderBare();
}
/** O Estúdio pede para a IDE abrir um projeto (path), o seletor de pasta (pick) ou só vir para a frente. */
const openIde = (ask = {}) => api('ide/open', {}, { method: 'POST', body: JSON.stringify(ask) }).catch((e) => toast(e.message || 'A IDE não respondeu.', 'err'));
// a IDE busca o pedido quando a janela volta para a frente (e, por garantia, de tempos em tempos)
const samePath = (a, b) => a.replace(/[\\/]+/g, '/').replace(/\/$/, '').toLowerCase() === b.replace(/[\\/]+/g, '/').replace(/\/$/, '').toLowerCase();
async function ideInbox() {
  if (DOC || STUDIO || !S.started) return;
  try {
    const r = await api('ide/open', {}, { quiet: true });
    if (!r.pick && !r.path) return;
    // o pedido veio do Estúdio: quando o projeto abrir aqui, o Estúdio fecha (a tela muda, em vez de sobrar uma janela)
    const before = S.project && S.project.path;
    // o BlueScreen foi aberto de novo com uma pasta: vem para cá se não há projeto; senão, ganha uma janela
    if (r.other) return !before || samePath(before, r.path) ? await openProject(r.path) : await api('ide/window', {}, { method: 'POST', body: JSON.stringify({ path: r.path }) });
    if (r.pick) await openProjectDialog(); else await openProject(r.path);
    const now = S.project && S.project.path;
    if (now && (now !== before || r.path)) api('studio', {}, { method: 'POST', body: JSON.stringify({ close: true }), quiet: true }).catch(() => {});
  } catch { /* fica para a próxima */ }
}
window.addEventListener('focus', ideInbox); document.addEventListener('visibilitychange', () => { if (!document.hidden) ideInbox(); }); setInterval(ideInbox, 15000);
// Rodapé: um plugin deixa um resumo curto na barra de baixo (a Agenda mostra o próximo compromisso), sem ocupar a barra lateral
const FOOTER = {
  set(id, { icon = '', text = '', title = '', run } = {}) {
    let el = document.querySelector(`#status [data-foot="${CSS.escape(id)}"]`);
    if (!el) { el = document.createElement('span'); el.className = 's foot'; el.dataset.foot = id; el.setAttribute('role', 'button'); el.tabIndex = 0; ($('#stNet') || $('#status').firstChild).after(el); }
    el.innerHTML = icon + `<span>${esc(text)}</span>`; el.title = title; el.onclick = run || null; el.onkeydown = (e) => { if (e.key === 'Enter' && run) run(); };
  },
  remove(id) { document.querySelector(`#status [data-foot="${CSS.escape(id)}"]`)?.remove(); },
};

// Estúdio (tela inicial): a IDE sem pasta de trabalho, virada para os plugins. O painel da esquerda fica recolhido e a
// área do editor vira a vitrine do que dá para usar sem projeto: as telas e as janelas dos plugins.
const STUDIO_HUES = ['#4C8DFF', '#8B5CF6', '#1FB5A3', '#F0A030', '#E85D9A', '#34C77B', '#E0685E', '#5BC0EB'];
function studioItems() {
  const about = (id) => { const p = BS.plugins && BS.plugins.list.find(x => x.id === id); return p && p.enabled !== false ? (p.description || '') : ''; };
  // a descrição do plugin é longa; o cartão fica com a primeira frase, sem o parêntese de detalhes
  const brief = (d) => { d = String(d || '').replace(/\s*\([^)]*\)/g, '').trim(); const m = d.match(/^.*?[.:;](\s|$)/); return (m ? m[0] : d).replace(/[.:;]\s*$/, ''); };
  return [
    ...BS.tools.list().filter(t => t.page && t.plugin).map(t => ({ id: t.id, icon: t.icon, title: t.title, desc: brief(about(t.plugin || t.id)), big: true, go: () => setTool(t.id) })),
    ...(BS.bubble && BS.bubble.list ? BS.bubble.list().filter(w => !w.footer).map(w => ({ id: w.id, icon: w.icon, title: w.title, desc: brief(about(w.plugin || w.id)), go: () => BS.bubble.open(w.id) })) : []),
  ].map((it, i) => ({ ...it, hue: STUDIO_HUES[i % STUDIO_HUES.length] }));
}
async function enterBare(app) {
  // no navegador (--web) não há janela para abrir: o Estúdio vai para outra aba
  if (!window.BS_DESKTOP) { window.open('/?studio=' + encodeURIComponent(app || '1'), '_blank'); return; }
  try { await api('studio', {}, { method: 'POST', body: JSON.stringify({ app: app || '' }) }); if (document.body.classList.contains('welcome')) desktop({ type: 'hide' }); }
  catch (e) { toast('Não deu para abrir o Estúdio: ' + e.message, 'err'); }
}
function renderBare() {
  const el = $('#bare'); if (!el) return;
  if (STUDIO && !S.active) SD.home = true; // fechou a última tela: volta para o início
  const on = STUDIO && SD.home;
  el.hidden = !on;
  if (STUDIO) {
    const pageTool = !!BS.tools.get(S.tool)?.page;
    document.body.classList.toggle('sd-at-home', on); document.body.classList.toggle('sd-hide-tool', on && pageTool);
    if ($('#sdCrumb')) $('#sdCrumb').textContent = on ? '' : (S.active && (S.active.title || S.active.name)) || document.querySelector('#tabs .tab.on')?.textContent.trim() || '';
    $('#sdStripHome')?.classList.toggle('on', on);
  }
  if (!on) return;
  const items = studioItems(), h = new Date().getHours();
  const hello = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  // a saudação, um cartão por plugin e os projetos recentes, que abrem na janela da IDE
  const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const recents = store.get('recents', []).slice(0, 5);
  const base = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || p;
  el.innerHTML = `<div class="sd">
    <header class="sd-top"><h1 class="sd-hello">${hello}</h1><p class="sd-date">${esc(today)}</p></header>
    <section class="sd-sec"><h2 class="sd-h">Plugins</h2>
    ${items.length ? `<div class="sd-grid">${items.map((it, i) => `<button class="sd-card" data-i="${i}" style="--hue:${it.hue};--d:${i * 40}ms">
      <span class="sd-ic">${it.icon || ''}</span>
      <span class="sd-tx"><b>${esc(it.title)}</b>${it.desc ? `<span>${esc(it.desc)}</span>` : ''}</span></button>`).join('')}</div>`
    : '<div class="sd-none">Nenhum plugin com tela própria está ligado. Ligue um em <a id="bareNone">Plugins</a>.</div>'}
    </section>
    <section class="sd-sec"><h2 class="sd-h">Projetos<small>abrem na janela da IDE</small></h2>
      <div class="sd-projs">${recents.map((p, i) => `<button class="sd-proj" data-p="${i}" title="${esc(p)}" style="--d:${(items.length + i) * 40}ms"><span class="av" style="background:${welColor(base(p))}">${esc(welInitials(base(p)))}</span><b>${esc(base(p))}</b><span class="pa">${esc(p)}</span></button>`).join('')}
        <button class="sd-proj ghost" id="sdPick">${I.open}<b>Abrir uma pasta…</b></button>
        <button class="sd-proj ghost" id="sdAll">${I.open}<b>Ver todos os projetos</b></button></div>
    </section>
  </div>`;
  el.querySelectorAll('.sd-card').forEach(b => b.onclick = () => studioOpen(items[+b.dataset.i].id));
  el.querySelectorAll('.sd-proj[data-p]').forEach(b => b.onclick = () => openIde({ path: recents[+b.dataset.p] }));
  $('#sdPick').onclick = () => openIde({ pick: true });
  $('#sdAll').onclick = () => openIde();
  if ($('#bareNone')) $('#bareNone').onclick = () => openTool('plugins');
}
