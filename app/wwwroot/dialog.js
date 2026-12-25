'use strict';
// ===== Diálogos e menus de contexto. =====
// diálogo modal: fundo escurecido e desfocado; Esc, Cancelar, o X ou um clique fora fecham
function dialog(id, html, bind) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div'); el.id = id; el.className = 'dlg scrim'; document.body.appendChild(el);
    el.addEventListener('mousedown', (e) => { if (e.target === el) el.hidden = true; });
  }
  el.innerHTML = `<div class="dlg-box" role="dialog" aria-modal="true"><button class="icon-btn dlg-x" data-close title="Fechar (Esc)">${I.x}</button>${html}</div>`; el.hidden = false;
  // cabeçalho (.dlg-hd) e botões (.actions) ficam parados; só o meio rola, para o título não sumir ao descer
  const kids = [...el.firstElementChild.children].filter(c => !c.classList.contains('dlg-x'));
  if (kids[0] && kids[0].classList.contains('dlg-hd')) kids.shift();
  if (kids.length && kids[kids.length - 1].classList.contains('actions')) kids.pop();
  if (kids.length) { const sc = document.createElement('div'); sc.className = 'dlg-scroll'; kids[0].before(sc); sc.append(...kids); }
  onClick(el, '[data-close]', () => { el.hidden = true; });
  bind?.(el);
  return el;
}

// o cabeçalho de sempre (kind: 'del' ou 'warn' muda a cor do ícone) e os botões Cancelar + o que faz (kind: 'danger')
const dlgHead = (icon, title, text, kind = '') => `<div class="dlg-hd"><span class="dlg-ic ${kind}">${icon}</span><div><h3>${title}</h3><p>${text}</p></div></div>`;
const dlgActions = (id, label, kind = 'primary') => `<div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip ${kind}" id="${id}">${label}</button></div>`;

// ===== Menu de contexto =====
// e: o evento, ou só o ponto { clientX, clientY } (menuBelow: logo abaixo de um botão)
const menuBelow = (el) => { const r = el.getBoundingClientRect(); return { clientX: r.left, clientY: r.bottom + 4 }; };
function showMenu(e, items, header) {
  e.preventDefault?.(); e.stopPropagation?.(); closeMenu();
  const m = menuEl('ctx', items, header);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(e.clientX, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(e.clientY, innerHeight - r.height - 8) + 'px';
}
// itens com sub: [...] abrem um submenu ao lado (passar o mouse ou clicar), como o "New ›" do IntelliJ
function menuEl(id, items, header) {
  const m = document.createElement('div'); m.className = 'ctx'; m.id = id;
  m.innerHTML = (header ? `<div class="hd">${esc(header)}</div><div class="sep"></div>` : '') + items.map((it, i) => it === '-' ? '<div class="sep"></div>' : `<div class="it${it.sub ? ' has-sub' : ''}" data-i="${i}">${it.icon || '<span style="width:16px;flex:none"></span>'}<span>${esc(it.label)}</span>${it.sub ? '<span class="k">›</span>' : it.k ? `<span class="k">${esc(it.k)}</span>` : ''}</div>`).join('');
  document.body.appendChild(m);
  m.querySelectorAll('.it').forEach(el => {
    const it = items[el.dataset.i];
    if (it.sub) { el.onmouseenter = el.onclick = () => subMenu(el, it.sub); return; }
    if (id === 'ctx') el.onmouseenter = () => $('#ctxSub')?.remove();
    el.onclick = () => { closeMenu(); it.action(); };
  });
  return m;
}
function subMenu(row, items) {
  if ($('#ctxSub')?.dataset.for === row.dataset.i) return;
  $('#ctxSub')?.remove(); $('#ctx .it.open')?.classList.remove('open'); row.classList.add('open');
  const s = menuEl('ctxSub', items); s.dataset.for = row.dataset.i;
  const r = row.getBoundingClientRect(), w = s.getBoundingClientRect();
  s.style.left = (r.right + w.width + 4 > innerWidth ? r.left - w.width - 2 : r.right + 2) + 'px';
  s.style.top = Math.max(8, Math.min(r.top - 5, innerHeight - w.height - 8)) + 'px';
}
function closeMenu() { $('#ctx')?.remove(); $('#ctxSub')?.remove(); }
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.ctx, #btnSaveMenu')) closeMenu(); });
window.addEventListener('blur', closeMenu);
