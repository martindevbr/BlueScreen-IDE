'use strict';
// ===== A barra da esquerda: os painéis, a ordem deles e os atalhos Alt+1 a 9. =====
// Os painéis (do núcleo e dos plugins) ficam em BS.tools; a barra da esquerda é desenhada a partir deles.
function renderStrip() {
  const el = $('#strip'); const tools = BS.tools.list();
  // Ao passar o mouse a barra se expande e mostra o nome de cada painel; --i escalona a entrada dos rótulos.
  let i = 0;
  const item = (attrs, icon, label, key, extra = '') => `<button class="icon-btn" ${attrs} aria-label="${esc(label)}" style="--i:${i++}">${icon}<span class="lbl">${esc(label)}</span>${key ? `<kbd class="k">${esc(key)}</kbd>` : ''}${extra}</button>`;
  // ocultos (stripHidden) somem da barra; no modo de arrumar aparecem apagados, com o olho para voltar
  const hid = new Set(stripHidden());
  const eye = (t) => STRIP.on ? `<span class="hide-t" role="button" title="${hid.has(t.id) ? 'Mostrar na barra' : 'Ocultar da barra'}">${hid.has(t.id) ? I.eyeOff : I.eye}</span>` : '';
  const btn = (t) => item(`data-tool="${esc(t.id)}"${hid.has(t.id) ? ' data-hid="1"' : ''}`, t.icon, t.title, hid.has(t.id) || !t.key ? '' : BS.keys.label(t.key), `<span class="badge" id="badge-${esc(t.id)}" hidden></span>${eye(t)}`);
  const shown = tools.filter(t => STRIP.on || !hid.has(t.id));
  let top = shown.filter(t => !stripBottom(t)).map(btn).join('');
  if (STUDIO) top = item('id="sdStripHome"', SD_HOME, 'Início', 'Alt+Home') + top + studioItems().filter(a => !a.big).map(a => item(`data-app="${esc(a.id)}"`, a.icon || '', a.title)).join('');
  const bottom = shown.filter(stripBottom).map(btn).join('') + item('id="btnRefresh"', I.refresh, 'Atualizar', 'F5');
  el.innerHTML = top + '<div class="grow"></div>' + bottom + (STRIP.on ? `<div class="arr-bar"><button class="chip" id="stripReset" title="Volta à ordem e aos atalhos de fábrica">Padrão</button><button class="chip primary" id="stripDone">Concluir</button></div>` : '');
  el.classList.toggle('arrange', STRIP.on);
  el.querySelectorAll('[data-hid]').forEach(b => b.classList.add('hid'));
  el.querySelectorAll('[data-tool]').forEach(b => {
    b.onclick = (e) => { if (e.target.closest('.hide-t')) { stripHide(b.dataset.tool); return; } if (STRIP.on || STRIP.eat) { STRIP.eat = false; return; } STUDIO ? studioOpen(b.dataset.tool) : setTool(b.dataset.tool); };
    b.onpointerdown = (e) => { if (!e.target.closest('.hide-t')) stripPress(e, b); };
    b.oncontextmenu = (e) => { e.preventDefault(); const d = BS.tools.get(b.dataset.tool); if (!d) return;
      // painel de plugin: de qual plugin ele é, para achar (e remover) quem o colocou na barra
      const p = d.plugin && BS.plugins.list.find(x => x.id === d.plugin);
      const mine = p ? [{ label: `Do plugin ${p.name}${p.user ? '' : ' (vem com o BlueScreen)'}`, icon: I.plug || I.gear, action: () => { if (BS.pluginStore && BS.pluginStore.installed) return BS.pluginStore.installed(p.id); setTool('plugins'); setTimeout(() => { const c = document.querySelector(`.plug[data-id="${CSS.escape(p.id)}"]`); if (c) { c.scrollIntoView({ block: 'center' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1600); } }, 60); } },
        ...(p.user ? [{ label: `Remover o plugin ${p.name}…`, icon: TRASH_ICON, action: () => pluginRemove(p) }] : [])] : [];
      showMenu(e, [{ label: 'Ocultar da barra', icon: I.eyeOff, action: () => stripHide(d.id, true) }, { label: 'Reorganizar a barra…', icon: I.grip, action: () => stripArrange(true) }, ...mine], d.title); };
  });
  $('#btnRefresh').onclick = refreshAll;
  if (STUDIO) { $('#sdStripHome').onclick = () => studioHome(); el.querySelectorAll('[data-app]').forEach(b => b.onclick = () => studioOpen(b.dataset.app)); }
  if (STRIP.on) { $('#stripDone').onclick = () => stripArrange(false); $('#stripReset').onclick = () => { store.set('stripOrder', null); store.set('stripHidden', []); toolKeys(); renderStrip(); }; }
  btnState();
}
// ----- reorganizar a barra: segurar um ícone por 2 s entra no modo de arrumar (a barra abre e os ícones tremem de leve);
// arrastar muda a ordem, inclusive entre o grupo de cima e o de baixo. Os atalhos Alt+1..9 seguem a posição.
// Concluir, Esc ou um clique fora sai. A ordem fica em store('stripOrder') = { top: [ids], bottom: [ids] }
const STRIP = { on: false, eat: false, timer: 0 };
const stripHidden = () => store.get('stripHidden', []);
// ocultar/mostrar um painel na barra (o atalho e a busca de ações continuam abrindo); hide: true/false ou alterna
function stripHide(id, hide) {
  const h = new Set(stripHidden()), d = BS.tools.get(id);
  if (hide ?? !h.has(id)) h.add(id); else h.delete(id);
  store.set('stripHidden', [...h]); toolKeys(); renderStrip();
  if (hide === true && d) toast(`${d.title} saiu da barra. Para voltar: segure um ícone por 2 s (ou botão direito › Reorganizar) e clique no olho.`);
}
const stripBottom = (t) => { const o = store.get('stripOrder', null); if (o) { if (o.bottom.includes(t.id)) return true; if (o.top.includes(t.id)) return false; } return !!t.bottom; };
function stripPress(e, b) {
  if (e.button !== 0) return;
  if (STRIP.on) { stripDrag(e, b); return; }
  const x0 = e.clientX, y0 = e.clientY;
  b.classList.add('holding');
  const cancel = () => { clearTimeout(STRIP.timer); b.classList.remove('holding'); removeEventListener('pointermove', move); removeEventListener('pointerup', cancel); removeEventListener('pointercancel', cancel); };
  const move = (ev) => { if (Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) > 6) cancel(); };
  addEventListener('pointermove', move); addEventListener('pointerup', cancel); addEventListener('pointercancel', cancel);
  // segurou: entra no modo e já sai arrastando o ícone, sem precisar soltar
  STRIP.timer = setTimeout(() => { cancel(); STRIP.eat = true; stripArrange(true); const nb = $(`#strip [data-tool="${CSS.escape(b.dataset.tool)}"]`); if (nb) stripDrag(e, nb); }, 2000);
}
function stripArrange(on) {
  if (STRIP.on === on) return;
  STRIP.on = on; renderStrip();
  if (on) {
    if (!store.get('stripHint', false)) { store.set('stripHint', true); toast('Arraste os ícones para mudar a ordem. Os atalhos Alt+1…9 seguem a posição. Esc conclui.'); }
    const out = (ev) => { if (!ev.target.closest('#strip')) stripArrange(false); };
    const esc = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); stripArrange(false); } };
    STRIP.off = () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc, true); };
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc, true);
  } else { STRIP.eat = false; STRIP.off && STRIP.off(); }
}
// arrastar: o ícone segue o ponteiro; os outros abrem espaço com uma animação curta (FLIP)
function stripDrag(e, b) {
  e.preventDefault();
  const el = $('#strip'), grab = e.clientY - b.getBoundingClientRect().top;
  try { b.setPointerCapture(e.pointerId); } catch {}
  b.classList.add('dragging');
  const items = () => [...el.querySelectorAll('[data-tool], .grow')].filter(n => n !== b);
  const follow = (y) => { b.style.transform = ''; b.style.transform = `translateY(${y - grab - b.getBoundingClientRect().top}px) scale(1.04)`; };
  const move = (ev) => {
    const y = ev.clientY; let ref = null;
    for (const n of items()) {
      const r = n.getBoundingClientRect();
      if (n.classList.contains('grow')) { if (y < r.top + Math.min(24, r.height / 2)) { ref = n; break; } if (y < r.bottom) { ref = n.nextElementSibling === b ? b.nextElementSibling : n.nextElementSibling; break; } continue; }
      if (y < r.top + r.height / 2) { ref = n; break; }
    }
    if (!ref) ref = $('#btnRefresh');
    if (ref !== b && ref !== b.nextElementSibling) {
      const sib = items(), before = new Map(sib.map(n => [n, n.getBoundingClientRect().top]));
      el.insertBefore(b, ref);
      for (const n of sib) { const d = before.get(n) - n.getBoundingClientRect().top; if (!d || n.classList.contains('grow')) continue; n.style.transition = 'none'; n.style.transform = `translateY(${d}px)`; requestAnimationFrame(() => { n.style.transition = ''; n.style.transform = ''; }); }
      stripSave(); stripKeys();
    }
    follow(y);
  };
  const up = () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); b.classList.remove('dragging'); b.style.transform = ''; stripSave(); toolKeys(); renderStrip(); };
  b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
}
// ordem atual da barra (lida da tela) e os atalhos na hora, enquanto arrasta
function stripSave() {
  const el = $('#strip'), ids = (sel) => [...el.querySelectorAll(sel)].map(n => n.dataset.tool);
  const all = [...el.children], g = all.findIndex(n => n.classList.contains('grow'));
  store.set('stripOrder', { top: all.slice(0, g).filter(n => n.dataset.tool).map(n => n.dataset.tool), bottom: all.slice(g + 1).filter(n => n.dataset.tool).map(n => n.dataset.tool) });
}
function stripKeys() { toolKeys(); document.querySelectorAll('#strip [data-tool]').forEach(n => { const d = BS.tools.get(n.dataset.tool); let k = n.querySelector('.k'); if (d && d.key) { if (!k) { k = document.createElement('kbd'); k.className = 'k'; n.querySelector('.lbl').after(k); } k.textContent = d.key; } else if (k) k.remove(); }); }
// atalhos dos painéis: os de fábrica (baseKey); com a barra reorganizada, Alt+1..9 vão pela posição na tela (cima e
// depois baixo), e quem tem atalho que não é número (Alt+F12 do Terminal) fica com o dele
const boundToolKeys = new Set();
function toolKeys() {
  const list = BS.tools.list();
  for (const d of list) d.key = d.baseKey;
  if (store.get('stripOrder', null)) {
    let n = 1; const hid = new Set(stripHidden());
    for (const d of [...list.filter(t => !stripBottom(t)), ...list.filter(stripBottom)]) { if (hid.has(d.id)) continue; if (d.baseKey && !/^Alt\+\d$/i.test(d.baseKey)) continue; d.key = n <= 9 ? 'Alt+' + n++ : undefined; }
  }
  for (const k of boundToolKeys) BS.keys.remove(k); boundToolKeys.clear();
  for (const d of list) if (d.key) { const id = d.id; BS.keys.add(d.key, () => setTool(id)); boundToolKeys.add(d.key); }
  // Alt+3 era o painel Histórico: se nenhum painel ficou com a tecla, ela abre o Histórico dentro de Alterações
  if (!BS.keys.map.has('Alt+3')) { BS.keys.add('Alt+3', () => showHistory()); boundToolKeys.add('Alt+3'); }
}
function setTool(t) {
  const def = BS.tools.get(t); if (!def) return;
  if (def.page) {
    // ícone de uma tela de plugin: abre a aba. Se o painel também é dele (render), a lista fica no lugar do painel
    // de arquivos; com a tela já na frente e o painel à mostra, o clique recolhe o painel, como nos outros
    if (!def.render) return BS.pages.open(def.page);
    // aba fixa já aberta: o clique no ícone só recolhe e mostra a lista, sem tirar da frente o arquivo que está aberto
    const pinOpen = BS.pages.isPinned(def.page) && BS.pages.isOpen(def.page) && S.tool === t, hidden = $('#app').classList.contains('no-tool');
    if ((BS.pages.isActive(def.page) || pinOpen) && S.tool === t && !hidden) { $('#app').classList.add('no-tool'); btnState(); BS.hooks.run('tool:show', t, false); return; }
    if (pinOpen && hidden) { $('#app').classList.remove('no-tool'); btnState(); renderTool(); BS.hooks.run('tool:show', t, true); return; }
    BS.pages.open(def.page); $('#app').classList.remove('no-tool'); S.tool = t; btnState(); renderTool(); BS.hooks.run('tool:show', t, true);
    return;
  }
  if (def.toggle) { if (!BS.dock || !BS.dock.claim(t)) def.toggle(); return; }
  if (S.tool === t && !$('#app').classList.contains('no-tool')) { $('#app').classList.add('no-tool'); btnState(); BS.hooks.run('tool:show', t, false); return; }
  $('#app').classList.remove('no-tool'); S.tool = t; btnState(); renderTool(); BS.hooks.run('tool:show', t, true);
}
function openTool(t) { const def = BS.tools.get(t); if (!def) return; if (def.page) { if (!(def.render && S.tool === t && BS.pages.isPinned(def.page) && BS.pages.isOpen(def.page))) BS.pages.open(def.page); if (!def.render) return; } if (def.toggle) { BS.dock && BS.dock.claim(t); def.toggle(true); return; } $('#app').classList.remove('no-tool'); S.tool = t; btnState(); renderTool(); BS.hooks.run('tool:show', t, true); }
function btnState() {
  const shown = !$('#app').classList.contains('no-tool');
  document.querySelectorAll('#strip [data-tool]').forEach(b => { const d = BS.tools.get(b.dataset.tool), pg = d && !d.render && d.page; b.classList.toggle('on', pg ? !!BS.pages && BS.pages.isActive(pg) : b.dataset.tool === S.tool && shown); });
  const p = $('#btnPanel'); if (p) { p.classList.toggle('on', shown); p.setAttribute('aria-expanded', shown); }
  if (BS.pages && BS.pages.sync) BS.pages.sync(); // abas fixas: só fica a do painel escolhido (viewer.js)
}
function renderTool() {
  const t = BS.tools.get(S.tool) || BS.tools.get('project'); S.tool = t.id;
  $('#toolTitle').textContent = t.title; $('#toolSub').textContent = ''; $('#toolActions').innerHTML = ''; $('#toolBody').onscroll = null;
  // painel de plugin que só funciona com um token do Cofre ("required" no plugin.json): a configuração no lugar dele
  if (t.plugin && BS.vault && BS.vault.gate && BS.vault.gate(t.plugin, $('#toolBody'), t)) return;
  try { if (t.render) t.render(); else if (t.page) BS.pages.open(t.page); }
  catch (e) { console.error(e); $('#toolBody').innerHTML = `<div class="errbox"><b>O painel ${esc(t.title)} falhou.</b><div>${esc(e.message)}</div></div>`; }
}
