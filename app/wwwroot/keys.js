'use strict';
// ===== Atalhos =====
// Tabela única de teclas (BS.keys): o núcleo registra as suas e os plugins registram as deles (ou substituem).
// Um handler que devolve false diz "não era comigo" e deixa o navegador seguir.
BS.keys.add('Ctrl+S', () => save());
BS.keys.add('Ctrl+Shift+S', () => saveAll());
BS.keys.add('Ctrl+P', () => openSearch('files'));
BS.keys.add('Ctrl+N', () => openSearch('classes'));
BS.keys.add('Ctrl+Shift+N', () => openSearch('files'));
BS.keys.add('Ctrl+Shift+F', () => openSearch('text'));
BS.keys.add('Ctrl+Shift+A', () => openSearch('actions'));
BS.keys.add('Ctrl+Alt+L', () => runLint());
BS.keys.add('F11', () => present(!$('#app').classList.contains('present')));
BS.keys.add('F5', () => refreshAll());
BS.keys.add('Alt+F1', () => treeLocate());
BS.keys.add('Ctrl+=', () => codeFont(S.fontSize + 1)); BS.keys.add('Ctrl++', () => codeFont(S.fontSize + 1)); BS.keys.add('Ctrl+Shift+=', () => codeFont(S.fontSize + 1));
BS.keys.add('Ctrl+-', () => codeFont(S.fontSize - 1)); BS.keys.add('Ctrl+0', () => codeFont(FONT.def));
BS.keys.add('Escape', () => { seClose(); if ($('#app').classList.contains('present')) present(false); const pp = $('#ppal'); if (pp) pp.hidden = true; document.querySelectorAll('.dlg').forEach(d => { d.hidden = true; }); closeMenu(); BS.hooks.run('escape'); return false; });
BS.keys.add('Alt+P', () => quickProject());
BS.keys.add('Ctrl+W', () => { if (!S.active) return false; askClose(S.active); });
BS.keys.add('Alt+ArrowDown', () => goDiff('next'));
BS.keys.add('Alt+ArrowUp', () => goDiff('previous'));
BS.keys.add('Alt+ArrowRight', () => { stepFile(1); });
BS.keys.add('Alt+ArrowLeft', () => { stepFile(-1); });
BS.keys.add('Alt+PageDown', () => { goCommit(S.changeMode === 'last' ? commitIx() + 1 : 0); });
BS.keys.add('Alt+PageUp', () => { if (S.changeMode === 'last') goCommit(commitIx() - 1); });
document.addEventListener('keydown', (e) => {
  const c = keyCombo(e);
  const base = KEYMAP.back[c] || (KEYMAP.to[c] ? null : c); // tecla trocada nas Configurações: vale a nova, a antiga fica livre
  if (!base) return;
  if (document.body.classList.contains('welcome') && !/^(Escape|F1|Ctrl\+Alt\+S|Ctrl\+,|Alt\+P)$/.test(base)) return; // sem projeto, a IDE está escondida
  if (modalOpen() && base !== 'Escape') return; // login ou diálogo aberto: os atalhos da IDE esperam
  // "+" sai com Shift em muitos teclados: Ctrl+Shift++ também vale como Ctrl++
  const h = BS.keys.get(base) || (base === c && e.shiftKey && e.key.length === 1 && !/[\p{L}\p{N}]/u.test(e.key) ? BS.keys.get(c.replace('Shift+', '')) : null); if (!h) return;
  if (h(e) !== false) e.preventDefault();
});
window.addEventListener('beforeunload', (e) => { if (S.tabs.some(t => t.dirty)) { e.preventDefault(); e.returnValue = ''; } });
