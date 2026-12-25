'use strict';
// ===== A barra de cima, a janela do aplicativo, o zoom, a apresentação, a rede no rodapé, o toque e a largura do painel. =====
$('#btnSave').onclick = save; $('#btnSaveMenu').onclick = saveMenu; renderSaveBtn();
function refreshAll() { S.overview = null; S.tree = {}; S.walk = {}; S.treeFresh = true; SE.index = null; SE.indexFor = null; if (S.project) seIndex(true); refreshProject(); loadProjects(); BS.hooks.run('refresh'); }
$('#btnView').onclick = () => { if (!S.active) return; const t = S.active; openFile(t.path, t.mode === 'diff' ? 'editor' : 'diff', undefined, undefined, t.project); };
$('#btnInline').onclick = () => { S.inline = !S.inline; store.set('inline', S.inline); $('#btnInline').classList.toggle('on', S.inline); diffEditor?.updateOptions({ renderSideBySide: !S.inline }); };
$('#btnWrap').onclick = () => { S.wrap = !S.wrap; store.set('wrap', S.wrap); $('#btnWrap').classList.toggle('on', S.wrap); editor?.updateOptions({ wordWrap: S.wrap ? 'on' : 'off' }); diffEditor?.updateOptions({ diffWordWrap: S.wrap ? 'on' : 'off', wordWrap: S.wrap ? 'on' : 'off' }); };
$('#btnInline').classList.toggle('on', S.inline); $('#btnWrap').classList.toggle('on', S.wrap);
$('#seBtn').onclick = () => openSearch();
// janela do aplicativo: barra de cima arrasta a janela, duplo clique maximiza, botões e bordas próprios
if (window.BS_DESKTOP) {
  document.documentElement.classList.add('desktop'); $('#winCtl').hidden = false;
  const free = (e) => e.button === 0 && !e.target.closest('button, input, a, select, .chip, #seBtn, .winctl');
  $('#top').addEventListener('mousedown', (e) => { if (free(e) && e.detail === 1) desktop({ type: 'drag' }); });
  $('#top').addEventListener('dblclick', (e) => { if (free(e)) desktop({ type: 'max' }); });
  $('#winCtl').querySelectorAll('button').forEach(b => b.onclick = () => DOC && b.dataset.w === 'close' ? BS_DOC_CLOSE() : desktop({ type: b.dataset.w }));
  document.querySelectorAll('.rz').forEach(r => r.addEventListener('mousedown', (e) => { e.preventDefault(); desktop({ type: 'resize', dir: r.dataset.r }); }));
  window.BS_WIN = { max(on) { document.documentElement.classList.toggle('maxed', !!on); const b = $('#winCtl [data-w="max"]'); if (b) b.title = on ? 'Restaurar' : 'Maximizar'; } };
  BS_WIN.max(window.BS_MAX);
}

// ===== Zoom da fonte do código: Ctrl + roda do mouse (Ctrl+0 volta, Ctrl+= / Ctrl+- também) =====
const FONT = { min: 9, max: 36, def: 13 };
function codeFont(size, quiet) {
  const n = Math.max(FONT.min, Math.min(FONT.max, Math.round(size)));
  S.fontSize = n; store.set('fontSize', n);
  const o = { fontSize: n, lineHeight: Math.round(n * 1.7) };
  editor?.updateOptions(o); diffEditor?.updateOptions(o); BS.hooks.run('codefont', n);
  if (!quiet) toast(`Fonte do código: ${n}px`, null, 'font');
}
S.fontSize = store.get('fontSize', FONT.def);
let wheelAcc = 0, wheelT = null;
window.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault(); // sem isso o navegador dá zoom na página inteira
  if ($('#app').classList.contains('present')) return;
  // touchpad e pinça mandam dezenas de eventos pequenos: soma o deslocamento e anda um passo a cada "clique" de roda
  wheelAcc += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
  clearTimeout(wheelT); wheelT = setTimeout(() => { wheelAcc = 0; }, 300);
  if (Math.abs(wheelAcc) < 50) return;
  const step = wheelAcc < 0 ? 1 : -1; wheelAcc = 0;
  // sobre uma área com zoom próprio (o terminal: data-zoom="terminal" + BS.zoom.terminal), muda só a letra dela
  const own = e.target.closest && e.target.closest('[data-zoom]'), fn = own && BS.zoom && BS.zoom[own.dataset.zoom];
  if (fn) fn(step); else codeFont(S.fontSize + step);
}, { passive: false, capture: true });

// o nome do projeto na barra de cima só mostra (a barra inteira arrasta a janela): o menu de projetos é o logo
$('#btnLogo').onclick = () => projectSwitcher();
$('#projChip').oncontextmenu = (e) => S.project && projectMenu(e, S.project);
function present(on) {
  $('#app').classList.toggle('present', on); const fs = on ? Math.max(18, S.fontSize + 5) : S.fontSize;
  const fs2 = on ? fs : S.fontSize; editor?.updateOptions({ fontSize: fs2, lineHeight: Math.round(fs2 * 1.7) }); diffEditor?.updateOptions({ fontSize: fs2, lineHeight: Math.round(fs2 * 1.7) });
  if (window.BS_DESKTOP) return desktop({ type: 'fullscreen', on }); // janela nativa em tela cheia
  if (on && document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$('#present-exit').onclick = () => present(false);

// ===== Rede =====
// a tela da rede é uma seção das Configurações (settings.js); o item do rodapé leva até ela
$('#stNet').onclick = () => BS.settings && BS.settings.open('rede');
$('#netToggle').onclick = async () => { try { S.net = await api('network', {}, { method: 'POST', body: JSON.stringify({ enable: !S.net.enabled }) }); renderNet(); toast(S.net.enabled ? 'Rede ligada' : 'Rede desligada'); } catch (e) { toast(e.message); } };
$('#netPlain').onclick = async () => { try { S.net = await api('network', {}, { method: 'POST', body: JSON.stringify({ enable: true, plain: !S.net.plain }) }); renderNet(); } catch (e) { toast(e.message); } };
function renderNet() {
  const n = S.net || { enabled: false, urls: [] };
  $('#netToggle').classList.toggle('on', n.enabled); $('#netInfo').hidden = !n.enabled;
  $('#btnSettings').classList.toggle('net-on', !!n.enabled); // ponto na engrenagem: este PC está aberto para a rede
  $('#stNet').textContent = n.enabled ? `rede · ${n.urls[0]?.url || ''}` : ''; $('#stNet').className = 's ' + (n.enabled ? 'net-on' : '');
  $('#netUrls').innerHTML = n.urls.map(u => `<div class="url"><span title="${esc(u.iface)}">${esc(u.url)}</span><button class="icon-btn" data-c="${esc(u.url)}" title="Copiar"><svg class="i" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button></div>`).join('');
  $('#netUrls').querySelectorAll('button').forEach(b => b.onclick = () => navigator.clipboard.writeText(b.dataset.c).then(() => toast('Copiado')).catch(() => {}));
  // QR code da página de instalação (/instalar): a câmera do celular abre e ela guia o resto (iPhone ou Android)
  const inst = n.enabled && n.urls[0] ? n.urls[0].url + '/instalar' : '';
  $('#netApp').hidden = !inst || !window.BS_QR;
  if (inst && window.BS_QR && $('#netQr').dataset.u !== inst) {
    $('#netQr').innerHTML = BS_QR.svg(inst, { label: 'QR code para instalar no celular' }); $('#netQr').dataset.u = inst;
    $('#netAppUrl').href = inst; $('#netAppUrl').textContent = inst;
  }
  // `print` só existe num núcleo que fala HTTPS
  const tls = n.enabled && n.print, choice = n.enabled && n.print != null;
  $('#netTls').hidden = !tls; $('#netPrint').textContent = n.print || ''; $('#netClear').hidden = !!tls;
  $('#netPlain').hidden = !choice; $('#netPlain').classList.toggle('on', !!n.plain); if (choice) $('#netPinFor').textContent = 'PIN de acesso (vale para um aparelho; depois aparece outro)';
  // PIN trocado depois de muitas tentativas erradas: o novo aparece aqui na hora (o popover se atualiza sozinho)
  const pinEl = $('#netPin'), changed = n.enabled && S.netPinChanges != null && (n.pinChanges || 0) > S.netPinChanges;
  pinEl.textContent = n.pin || '';
  if (changed) { pinEl.classList.remove('flash'); void pinEl.offsetWidth; pinEl.classList.add('flash'); toast('Muitos PINs errados pela rede: o PIN foi trocado para ' + (n.pin || ''), 'err', 'netpin'); }
  if (n.enabled) S.netPinChanges = n.pinChanges || 0;
  const lock = $('#netLock');
  lock.hidden = !(n.enabled && (n.lockedFor || n.pinChanges));
  lock.textContent = n.lockedFor ? `Muitos PINs errados: o login pela rede está fechado por mais ${n.lockedFor} s${n.pinChanges ? '; o PIN acima é o novo' : ''}.` : n.pinChanges ? 'O PIN foi trocado depois de muitas tentativas erradas: use o de cima.' : '';
  if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') { $('#netToggle').style.display = 'none'; }
}

// Arrastar com mouse, caneta ou dedo (Pointer Events): move(ev) a cada passo, done(ev) ao soltar ou cancelar.
// O ponteiro fica preso à alça (setPointerCapture): passar por cima de um iframe (preview) não perde o arraste.
// A alça precisa de touch-action: none no CSS, senão o dedo rola a página em vez de arrastar.
function pointerDrag(e, move, done) {
  const el = e.currentTarget; try { el.setPointerCapture(e.pointerId); } catch {}
  const mv = (ev) => { if (ev.pointerId === e.pointerId) move(ev); };
  const up = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    try { el.releasePointerCapture(e.pointerId); } catch {}
    if (done) done(ev);
  };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

// ===== Tela de toque e tela estreita (celular pela rede local) =====
// Até 640px o painel lateral flutua por cima do editor: o botão #btnPanel no topo mostra/esconde, e abrir uma aba
// esconde o painel. Toque único abre arquivo na árvore; segurar o dedo (toque longo) abre o menu de contexto.
function narrow() { return matchMedia('(max-width: 640px)').matches; }
var lastPointer = 'mouse'; // tipo do último ponteiro: 'touch' muda o clique na árvore
function hideToolIfNarrow() { if (narrow() && !$('#app').classList.contains('no-tool')) { $('#app').classList.add('no-tool'); btnState(); } }
(() => {
  let t = 0, x0 = 0, y0 = 0, firedAt = 0, target = null;
  const clear = () => { clearTimeout(t); t = 0; };
  const recent = () => Date.now() - firedAt < 800;
  addEventListener('pointerdown', (e) => {
    lastPointer = e.pointerType || 'mouse'; clear();
    if (e.pointerType !== 'touch') return;
    x0 = e.clientX; y0 = e.clientY; target = e.target;
    // o editor, o terminal e os campos de texto têm o toque longo deles (selecionar, colar)
    if (target.closest('input, textarea, select, .monaco-editor, .xterm, iframe')) return;
    t = setTimeout(() => {
      t = 0; firedAt = Date.now();
      target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x0, clientY: y0, button: 2 }));
      try { navigator.vibrate && navigator.vibrate(12); } catch {}
    }, 550);
  }, true);
  addEventListener('pointermove', (e) => { if (t && Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) > 10) clear(); }, true);
  addEventListener('pointerup', clear, true); addEventListener('pointercancel', clear, true);
  // o navegador abriu o menu sozinho (Android): vale o dele; se o nosso já abriu, o dele não abre de novo
  addEventListener('contextmenu', (e) => { if (!e.isTrusted) return; if (t) clear(); else if (recent()) { e.preventDefault(); e.stopPropagation(); } }, true);
  // soltar o dedo depois do toque longo não vira clique (nem fecha o menu que acabou de abrir)
  for (const ev of ['click', 'mousedown']) addEventListener(ev, (e) => { if (recent()) { e.preventDefault(); e.stopPropagation(); } }, true);
})();
$('#btnPanel').onclick = () => {
  if ($('#app').classList.contains('no-tool')) openTool(S.tool || 'project');
  else { $('#app').classList.add('no-tool'); btnState(); }
};

// ===== Sidebar redimensionável =====
// a largura lembrada vale até onde a janela deixa (mesmo limite do arrastar)
const fitTw = () => $('#app').style.setProperty('--tw', Math.max(180, Math.min(innerWidth - 400, store.get('tw', 300))) + 'px');
fitTw(); window.addEventListener('resize', () => { if (!document.body.classList.contains('resizing')) fitTw(); });
$('#toolResize').addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return; e.preventDefault(); const h = $('#toolResize'); h.classList.add('on'); document.body.classList.add('resizing');
  // com o painel à direita (dock.js, tool-right), a borda de arrastar é a da esquerda
  const right = $('#app').classList.contains('tool-right');
  const move = (ev) => { const w = Math.max(180, Math.min(innerWidth - 400, right ? innerWidth - ev.clientX - 8 : ev.clientX - 40)); $('#app').style.setProperty('--tw', w + 'px'); $('#app').classList.remove('no-tool'); btnState(); };
  const up = () => { h.classList.remove('on'); document.body.classList.remove('resizing'); store.set('tw', parseInt($('#app').style.getPropertyValue('--tw')) || 300); };
  pointerDrag(e, move, up);
});
$('#toolResize').addEventListener('dblclick', () => { $('#app').style.setProperty('--tw', '300px'); store.set('tw', 300); });
