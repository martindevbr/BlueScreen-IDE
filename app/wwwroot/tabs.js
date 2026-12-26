'use strict';
// ===== As abas: abrir, ativar, fechar, salvar e o salvamento automático. =====
// a chave leva o projeto: o mesmo caminho em dois projetos são abas (e arquivos) diferentes
function tabKey(path, mode, project = S.project?.path) { return (project || '') + '|' + path + '::' + (mode === 'diff' ? S.changeMode + ':' + (S.rev || '') + (S.changeMode === 'range' ? '<' + (S.base || '') : '') : 'editor'); }
// URI do modelo: única por aba e terminando no nome real do arquivo (o worker do TypeScript decide .ts/.js pela extensão)
const tabUri = (tab) => monaco.Uri.parse('bs:/' + encodeURIComponent(tab.key) + '/' + encodeURIComponent(fileName(tab.path)));
// preview: aberta pela lista de Alterações; ao andar para o próximo arquivo, ela é trocada em vez de empilhar
// project: o da aba que pede (reabrir uma aba de outro projeto); sem ele, o projeto aberto
// OPENING: aberturas em andamento por chave (o mesmo arquivo pedido duas vezes espera a primeira, em vez de criar o
// modelo duas vezes); openSeq: só a abertura mais recente leva o foco (uma resposta lenta não rouba a aba de outra)
const OPENING = new Map(); let openSeq = 0;
async function openFile(path, mode, line, preview, project) {
  ensureEditors();
  mode = mode || 'editor'; // sem o modo, a aba nasceria com o editor escondido (activate só mostra editor/diff/view)
  const proj = project || S.project.path;
  // diff de outro projeto: o Git/SVN e as Alterações são do projeto aberto
  if (mode === 'diff' && proj !== S.project.path) return toast('O arquivo é de outro projeto: abra o projeto para ver o diff');
  // imagens, PDF, áudio, vídeo, fontes e binários conhecidos abrem no visualizador (viewer.js)
  const vk = mode !== 'diff' && proj === S.project.path && BS.fileViewer?.kind(path);
  if (vk) return BS.fileViewer.open(path, vk, line);
  const key = tabKey(path, mode, proj);
  const my = ++openSeq;
  let tab = S.tabs.find(t => t.key === key);
  if (!tab && OPENING.has(key)) { await OPENING.get(key); tab = S.tabs.find(t => t.key === key); if (!tab) return; }
  if (!tab) {
    tab = { key, path, mode, project: proj, lang: langOf(path), changeMode: S.changeMode, rev: S.rev, cmpBase: S.changeMode === 'range' ? S.base : undefined };
    let opened; OPENING.set(key, new Promise(r => { opened = r; }));
    try {
      if (mode === 'diff') {
        const d = await vcDiff(path); // commits guardados e pré-carregados (vcs.js)
        tab.original = monaco.editor.createModel(d.original, tab.lang);
        tab.model = monaco.editor.createModel(d.modified, tab.lang, tabUri(tab));
        tab.editable = S.changeMode === 'working' || (S.changeMode === 'range' && !S.rev); // Comparar com o disco: o lado direito é o arquivo
        if (tab.editable) { tab.enc = d.encoding; tab.bom = !!d.bom; } // lado do disco: grava de volta na mesma codificação
      } else {
        const [f] = await Promise.all([api('file', { project: proj, file: path }), BS.drafts?.ready()]);
        if (f.binary) return BS.fileViewer ? BS.fileViewer.open(path, 'hex') : toast('Arquivo binário');
        if (f.tooBig) return BS.fileViewer ? BS.fileViewer.openBig(path, f.size, line) : toast('Arquivo grande demais');
        tab.model = monaco.editor.createModel(f.content, tab.lang, tabUri(tab));
        tab.editable = true; tab.stamp = f.mtime + ':' + f.size; // data/tamanho no disco: base para notar alterações de fora
        tab.enc = f.encoding; tab.bom = f.bom; // Windows-1252 / BOM: o arquivo é gravado de volta do mesmo jeito
        if (proj === S.project.path && S.project.vcs && S.changes.some(c => c.path === path && c.code !== '?')) {
          api('diff', { project: proj, file: path, mode: 'working' }).then(d => { tab.base = d.original; gutterMarks(tab); }).catch(() => {});
        }
      }
      tab.saved = tab.model.getValue(); tab.model._tab = tab;
      tab.preview = !!preview;
      S.tabs.push(tab); BS.hooks.run('tab:open', tab); liveLintSoon(tab, 0);
    } catch (e) { toast(e.message); return; }
    finally { OPENING.delete(key); opened(); }
  } else if (!preview) tab.preview = false; // aberta de propósito por outro caminho: fica
  if (tab.mode === 'diff' && tab.changeMode === 'last') markSeen(path, tab.rev);
  if (my !== openSeq) return; // outro arquivo foi pedido enquanto este carregava: a aba fica aberta, sem o foco
  activate(tab); seRemember(path);
  if (line) revealAt(tab.mode === 'diff' ? diffEditor.getModifiedEditor() : editor, line);
}
// O editor acabou de sair de display:none: sem layout() o Monaco ainda acha que tem altura 0 e não rola.
// Repete depois do próximo frame (o diff recalcula as linhas de forma assíncrona) e pisca a linha de destino.
function revealAt(ed, line, col = 1) {
  const n = Math.max(1, Math.min(line, ed.getModel() ? ed.getModel().getLineCount() : line));
  const go = () => { ed.layout(); ed.setPosition({ lineNumber: n, column: col }); ed.revealLineInCenter(n, monaco.editor.ScrollType.Immediate); };
  go(); requestAnimationFrame(go); setTimeout(go, 120);
  ed.focus();
  const ids = ed.deltaDecorations([], [{ range: new monaco.Range(n, 1, n, 1), options: { isWholeLine: true, className: 'flash-line' } }]);
  setTimeout(() => ed.deltaDecorations(ids, []), 1500);
}
function activate(tab) {
  if (S.active && S.active !== tab) autoSaveAll(); // trocar de aba salva as outras
  S.active = tab; viewer = tab.mode;
  hideToolIfNarrow(); // tela estreita: o painel flutua por cima do editor; abrir a aba mostra o arquivo
  $('#welcome').hidden = true;
  $('#ed').style.display = tab.mode === 'editor' ? '' : 'none';
  $('#dd').style.display = tab.mode === 'diff' ? '' : 'none';
  $('#vw').style.display = tab.mode === 'view' ? '' : 'none';
  if (tab.mode === 'view') BS.fileViewer.show(tab);
  else if (tab.mode === 'diff') { diffEditor.setModel({ original: tab.original, modified: tab.model }); diffEditor.getModifiedEditor().updateOptions({ readOnly: !tab.editable }); diffEditor.getModifiedEditor().focus(); }
  else { editor.setModel(tab.model); editor.updateOptions({ readOnly: !tab.editable }); editor.focus(); if (tab.base) gutterMarks(tab); }
  $('#stLang').textContent = tab.lang;
  renderTabs(); renderCrumbs(); lintMarkers(tab); updateDiffInfo(); syncUnsaved();
  if (S.tool === 'changes') renderChanges();
  if (STUDIO && SD.home) { SD.home = false; renderBare(); }
  BS.hooks.run('tab:activate', tab); // plugins decoram o editor (ex.: linhas com problemas apontados por um plugin)
}
function renderTabs() {
  $('#editor').classList.toggle('no-tabs', !S.tabs.length);
  $('#tabs').innerHTML = S.tabs.map(t => `<div class="tab ${t === S.active ? 'on' : ''} ${t.dirty ? 'dirty' : ''} ${t.conflict || t.gone ? 'ext-c' : ''} ${t.virtual && !t.page ? 'virtual' : ''} ${t.pinned ? 'pinned' : ''}" data-k="${esc(t.key)}" title="${esc(t.page ? t.title : t.virtual ? t.title + ' (só leitura)' : t.path)}" draggable="${!t.pinned}" role="tab">${t.page ? `<span class="pg-ic">${BS.pages.icon(t.page)}</span>` : treeIcon({ name: fileName(t.path) })}${t.mode === 'diff' ? `<span class="mode${t.owner ? ' ext' : ''}">${t.owner ? (t.cmpLabel || 'EXTERNO') : t.changeMode === 'working' ? 'DIFF' : t.changeMode === 'range' ? 'COMPARAR' : 'COMMIT'}</span>` : ''}<span class="nm${t.project === S.project?.path ? codeCls(t.path) : ''}">${esc(fileName(t.path))}</span>${t.pinned ? (t.dirty ? '<span class="pin-dot" title="Não salvo"></span>' : '') : `<button class="x" title="${t.dirty ? 'Não salvo. Fechar' : 'Fechar'}"><svg class="i" viewBox="0 0 24 24" style="width:12px;height:12px"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`}</div>`).join('');
  $('#tabs').querySelectorAll('.tab').forEach(el => {
    const t = S.tabs.find(x => x.key === el.dataset.k);
    el.onclick = (e) => e.shiftKey ? askClose(t) : activate(t);
    const x = el.querySelector('.x'); if (x) x.onclick = (e) => { e.stopPropagation(); askClose(t); };
    el.onauxclick = (e) => { if (e.button === 1) askClose(t); };
    el.oncontextmenu = (e) => tabMenu(e, t);
    // arrastar para reordenar
    el.ondragstart = (e) => { if (t.pinned) return e.preventDefault(); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/bs-tab', t.key); el.classList.add('drag'); };
    el.ondragend = () => { el.classList.remove('drag'); document.querySelectorAll('.tab.drop-l,.tab.drop-r').forEach(x => x.classList.remove('drop-l', 'drop-r')); };
    el.ondragover = (e) => { if (!e.dataTransfer.types.includes('text/bs-tab')) return; e.preventDefault(); const r = el.getBoundingClientRect(); const left = e.clientX < r.left + r.width / 2; el.classList.toggle('drop-l', left); el.classList.toggle('drop-r', !left); };
    el.ondragleave = () => el.classList.remove('drop-l', 'drop-r');
    el.ondrop = (e) => {
      e.preventDefault(); const from = S.tabs.find(x => x.key === e.dataTransfer.getData('text/bs-tab')); if (!from || from === t) return renderTabs();
      const r = el.getBoundingClientRect(); const after = t.pinned || e.clientX >= r.left + r.width / 2; // nada entra antes da aba fixa
      S.tabs.splice(S.tabs.indexOf(from), 1); S.tabs.splice(S.tabs.indexOf(t) + (after ? 1 : 0), 0, from); renderTabs();
    };
  });
  $('#tabs').querySelector('.tab.on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  syncUnsaved(); btnState();
}
function closeTab(t) {
  if (!S.tabs.includes(t)) return; // já fechada (ex.: o diff "EXTERNO", que sai junto com a aba dona)
  S.tabs.filter(x => x.owner === t).forEach(closeTab); // diff "EXTERNO" usa o mesmo modelo da aba dona
  // fechar = salvar (o texto vai junto: o modelo é descartado já); espera a gravação que estiver em curso
  const pend = S.autoSave && t.dirty && !t.owner && !t.conflict && !t.gone ? closeSave(t, t.model?.getValue()) : null;
  const i = S.tabs.indexOf(t); S.tabs.splice(i, 1);
  if (t.original && diffEditor?.getModel()?.original === t.original) diffEditor.setModel(null); // o Monaco reclama de modelo descartado ainda em uso
  if (!t.owner) { BS.hooks.run('tab:close', t); t.model?.dispose(); }
  t.original?.dispose();
  if (S.active === t) { const n = S.tabs[i] || S.tabs[i - 1]; if (n) activate(n); else { S.active = null; viewer = null; $('#welcome').hidden = false; $('#ed').style.display = 'none'; $('#dd').style.display = 'none'; $('#vw').style.display = 'none'; $('#diffInfo').hidden = true; $('#stLang').textContent = ''; $('#stPos').textContent = ''; renderTabs(); renderCrumbs(); renderDashboard(); } }
  else renderTabs();
  // janela de documento: sem o documento, a janela fecha (depois de gravar, se estava gravando)
  if (DOC && !S.tabs.length) (pend || Promise.resolve()).then(() => { if (!S.tabs.length) desktop({ type: 'close' }); });
}
// Gravação de uma aba que acabou de ser fechada com o salvamento automático: entra depois da que estiver em curso
// (senão as últimas teclas se perdem) e, se não gravar, o arquivo volta numa aba com o texto, sem perder nada.
async function closeSave(t, body) {
  if (t.mode !== 'view' && body == null) return;
  while (t.saving) await new Promise(r => setTimeout(r, 30));
  await saveTab(t, t.mode === 'view' ? true : 'close', body);
  if (t.mode === 'view' || t.saved === body) return;
  toast(`${fileName(t.path)} não foi salvo: o texto voltou para uma aba`, 'err');
  if (!S.project || S.project.path !== t.project) return;
  await openFile(t.path, 'editor', undefined, undefined, t.project);
  const n = S.tabs.find(x => x.key === tabKey(t.path, 'editor', t.project));
  if (n?.model && n.model.getValue() !== body) n.model.setValue(body);
}
// fechar pelo usuário (X, Ctrl+W, menu): se alguma aba perderia alterações, pergunta antes.
// Com o salvamento automático, fechar já salva; só pergunta quando ele não pode gravar (conflito, arquivo apagado).
const closeWindow = () => S.tabs.some(losesWork) ? askClose(S.tabs.slice()) : desktop({ type: 'close' });
// aba de diff que edita o arquivo de outra aba (o mesmo modelo): os problemas e o "alterado" são os dela
function sideTab(tab, about, left) {
  const x = { path: tab.path, mode: 'diff', owner: tab, project: tab.project, lang: tab.lang, editable: true, model: tab.model, original: monaco.editor.createModel(left, tab.lang), ...about };
  Object.defineProperty(x, 'problems', { get: () => tab.problems });
  Object.defineProperty(x, 'dirty', { get: () => tab.dirty, set() {} });
  S.tabs.splice(S.tabs.indexOf(tab) + 1, 0, x);
  return x;
}
const losesWork = (t) => t.dirty && !t.owner && (!!t.page || !(S.autoSave && !t.conflict && !t.gone)); // tela de plugin: o salvamento automático não grava, então sempre pergunta
window.BS_APP_QUIT = async () => {
  // plugins com trabalho não salvo (um fluxo aberto no Automator) podem segurar a saída; o gancho pode ser assíncrono
  for (const fn of BS.hooks.filters['app:can-quit'] || []) { try { if (await fn(true) === false) return; } catch (e) { console.error('app:can-quit', e); } }
  const quit = () => desktop({ type: 'quit' });
  if (!S.tabs.some(t => t.dirty && !t.owner)) return quit();
  dialog('quitAppDlg', `<div class="dlg-hd"><div><h3>Sair do BlueScreen?</h3><p>Há arquivos com alterações não salvas.</p></div></div><div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip danger" id="quitDrop">Sair sem salvar</button><button class="chip primary" id="quitSave">Salvar e sair</button></div>`, el => {
    el.querySelector('#quitDrop').onclick = async () => { el.hidden = true; await BS.drafts?.dropAll(); quit(); };
    el.querySelector('#quitSave').onclick = async () => {
      await saveAll();
      if (S.tabs.some(t => t.dirty && !t.owner)) return toast('Salve ou resolva os conflitos antes de sair.', 'err');
      el.hidden = true; quit();
    };
  });
};
function askClose(list) {
  list = [].concat(list).filter(t => t && S.tabs.includes(t) && !t.pinned); // a aba fixa sai quando o painel dela sai
  const risky = list.filter(losesWork);
  if (!risky.length) return list.forEach(t => S.tabs.includes(t) && closeTab(t));
  const one = risky.length === 1, name = one ? fileName(risky[0].path) : '';
  dialog('closeDlg', `${dlgHead(SAVE_ICO, `${one ? `Fechar "${esc(name)}" sem salvar?` : `Fechar ${risky.length} arquivos sem salvar?`}`, one ? esc(risky[0].page ? (BS.pages.get(risky[0].page)?.unsaved?.() || '') : risky[0].path) : risky.map(t => esc(fileName(t.path))).join(', '), 'warn')}
    <p class="del-msg">${one ? (risky[0].page ? 'Há alterações que ainda não foram salvas.' : 'O arquivo tem alterações que ainda não foram salvas.') : 'Esses arquivos têm alterações que ainda não foram salvas.'} Se fechar sem salvar, elas serão perdidas.</p>
    <div class="actions"><button class="chip" data-close>Cancelar</button><span class="spacer"></span><button class="chip danger" id="clsDrop">Fechar sem salvar</button><button class="chip primary" id="clsSave">Salvar e fechar</button></div>`, (el) => {
    const go = $('#clsSave'), drop = $('#clsDrop');
    go.focus();
    el.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); el.hidden = true; } };
    go.onclick = async () => {
      go.disabled = drop.disabled = true;
      for (const t of risky) if (S.tabs.includes(t)) await saveTab(t);
      el.hidden = true;
      const left = risky.filter(t => S.tabs.includes(t) && t.dirty); // não gravou (erro, conflito): fica aberta
      list.filter(t => !left.includes(t) && S.tabs.includes(t)).forEach(closeTab);
      if (left.length) activate(left[0]);
    };
    drop.onclick = async () => {
      go.disabled = drop.disabled = true; el.hidden = true;
      for (const t of risky) { await BS.fileViewer.custom[t.kind]?.discard?.(t); t.dirty = false; } // arquivo grande: o núcleo guarda as edições, descarta lá também
      list.filter(t => S.tabs.includes(t)).forEach(closeTab);
    };
  });
}
function renderCrumbs() {
  const el = $('#crumbPath');
  $('#editor').classList.toggle('pg-on', !!(S.active?.page)); // tela de plugin: sem a trilha do arquivo, a tela fica com a altura toda
  if (!S.active) { el.innerHTML = ''; return; }
  if (S.active.page) { el.innerHTML = ''; $('#btnView').classList.remove('on'); return; }
  // trilha clicável: cada pasta abre a árvore naquele ponto
  const segs = S.active.path.split('/'); const parts = [S.project?.name, ...segs];
  el.innerHTML = parts.map((p, i) => `<span class="cr ${i === parts.length - 1 ? 'last' : ''}" data-i="${i}">${esc(p)}</span>`).join('<span class="sep">›</span>');
  onClick(el, '.cr', (c) => { const i = +c.dataset.i; if (i === parts.length - 1) return treeLocate(); treeReveal(segs.slice(0, i).join('/')); });
  $('#btnView').classList.toggle('on', S.active.mode === 'diff');
}
function markDirty(model) {
  const t = model._tab; if (!t) return;
  // o tamanho responde quase sempre, sem montar o texto inteiro a cada tecla
  const d = model.getValueLength() !== t.saved.length || model.getValue() !== t.saved;
  if (d !== t.dirty) { t.dirty = d; renderTabs(); syncUnsaved(); }
  BS.hooks.run('tab:edit', t);
  if (d) autoSaveSoon();
  liveLintSoon(t);
}
// abas com o que salvar (as de arquivo grande editam pelo núcleo, sem modelo do Monaco)
const savable = (t) => t.dirty && !t.owner && (t.editable || t.mode === 'view');
async function save() { const t = S.active && (S.active.owner || S.active); if (t) await saveTab(t); }
async function saveAll() {
  const list = S.tabs.filter(savable);
  for (const t of list) await saveTab(t, list.length > 1 ? 'all' : false);
  if (list.length > 1) toast(`${list.length} arquivos salvos`, 'ok', 'save'); else if (!list.length) toast('Nada para salvar', null, 'save');
}
// auto: salvamento automático (sem aviso, não grava por cima de conflito com o disco)
// body: texto já capturado (a aba está sendo fechada e o modelo vai ser descartado)
async function saveTab(t, auto, body) {
  if (t?.mode === 'view') return BS.fileViewer.save(t, auto); // arquivo grande: o núcleo grava as edições
  if (!t || !t.editable || t.owner) return;
  if (auto === true && (t.conflict || t.gone || !t.dirty || t.saving)) return;
  // o arquivo mudou fora da IDE desde a última leitura? confere (e mescla) antes de gravar por cima
  if (BS.ext && !(await BS.ext.beforeSave(t))) return;
  const live = () => !t.model.isDisposed();
  t.saving = true;
  try {
    if (body == null) body = t.model.getValue();
    t.pending = body;
    // expect*: como o arquivo estava quando foi lido; se mudou no disco nesse meio-tempo, o núcleo recusa (409)
    const [em, es] = (t.stamp || '').split(':');
    const r = await api('file', { project: t.project, file: t.path, encoding: t.enc && t.enc !== 'utf-8' ? t.enc : null, bom: t.bom ? 1 : null, expectMtime: t.stamp ? em : null, expectSize: t.stamp ? es : null, win: BS.drafts?.id, stamp: t.stamp }, { method: 'PUT', body });
    t.saved = body; if (r.mtime) t.stamp = r.mtime + ':' + r.size;
    if (!live()) return;
    t.dirty = t.model.getValue() !== body; renderTabs();
    BS.hooks.run('tab:save', t);
    // sincroniza outras abas do mesmo arquivo (as com alterações próprias não salvas ficam como estão)
    S.tabs.filter(x => x !== t && x.model !== t.model && x.path === t.path && x.project === t.project && x.editable && !x.dirty).forEach(x => { x.model.setValue(t.saved); x.saved = t.saved; x.dirty = false; x.stamp = t.stamp; });
    // sem aviso: a aba perde a marca de "não salvo" e o lint aparece na barra de status (e em Problemas, se houver)
    runLint(t, auto ? 'auto' : true);
    refreshProject();
  } catch (e) {
    // mudou fora da IDE entre a conferência e a gravação: o sync.js lê o disco e mostra o conflito (diff EXTERNO)
    if (e.status === 409 && e.data?.conflict && BS.ext) { t.pending = null; t.saving = false; await BS.ext.check(t); toast(`${fileName(t.path)} mudou fora da IDE: confira o diff antes de salvar`, 'err', 'ext:' + t.key); return; }
    toast('Erro ao salvar ' + fileName(t.path) + ': ' + e.message, 'err');
  }
  finally { t.pending = null; t.saving = false; }
}

// ===== Salvamento automático (como o IntelliJ) =====
// Grava sozinho quando você para de digitar (1,5 s), troca de aba, fecha a aba ou sai da janela.
// Arquivo em conflito com uma alteração externa não é gravado: espera você decidir no diff EXTERNO.
const AUTO_IDLE = 1500;
S.autoSave = store.get('autoSave', false);
let autoT = null;
function autoSaveSoon() { if (!S.autoSave) return; clearTimeout(autoT); autoT = setTimeout(autoSaveAll, AUTO_IDLE); }
function autoSaveAll() { clearTimeout(autoT); if (!S.autoSave) return; S.tabs.filter(savable).forEach(t => saveTab(t, true)); }
function setAutoSave(on) {
  S.autoSave = !!on; store.set('autoSave', S.autoSave); renderSaveBtn();
  toast(S.autoSave ? 'Salvamento automático ligado' : 'Salvamento automático desligado', 'ok', 'save');
  if (S.autoSave) autoSaveAll();
}
function renderSaveBtn() {
  $('#saveGrp').classList.toggle('auto', S.autoSave);
  const b = $('#btnSave');
  b.title = S.autoSave ? 'Salvamento automático ligado · clique para salvar o arquivo atual agora (Ctrl+S)' : 'Salvar arquivo atual (Ctrl+S)';
  b.querySelector('span').textContent = S.autoSave ? 'Auto' : 'Salvar';
}
const SAVE_ICO = svg('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>');
function saveMenu(e) {
  e.preventDefault(); e.stopPropagation();
  if ($('#ctx')?.dataset.menu === 'save') return closeMenu();
  closeMenu();
  const m = document.createElement('div'); m.className = 'ctx save-menu'; m.id = 'ctx'; m.dataset.menu = 'save';
  const n = S.tabs.filter(savable).length;
  const cur = S.active && (S.active.owner || S.active);
  m.innerHTML = `<div class="it${cur && (cur.editable || cur.mode === 'view' && cur.dirty) ? '' : ' off'}" data-a="cur">${SAVE_ICO}<span>Salvar arquivo atual</span><span class="k">Ctrl+S</span></div>`
    + `<div class="it${n ? '' : ' off'}" data-a="all">${SAVE_ICO}<span>Salvar todos${n ? ` (${n})` : ''}</span><span class="k">Ctrl+Shift+S</span></div>`
    + `<div class="sep"></div><label class="it chk"><input type="checkbox" ${S.autoSave ? 'checked' : ''}><span class="tx"><span>Salvar automaticamente</span><small>Ao parar de digitar, trocar de aba ou sair da janela</small></span></label>`;
  document.body.appendChild(m);
  const r = $('#saveGrp').getBoundingClientRect(), w = m.getBoundingClientRect().width;
  m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; m.style.top = (r.bottom + 6) + 'px';
  m.querySelector('[data-a="cur"]').onclick = () => { closeMenu(); save(); };
  m.querySelector('[data-a="all"]').onclick = () => { closeMenu(); saveAll(); };
  m.querySelector('input').onchange = (ev) => setAutoSave(ev.target.checked);
}
window.addEventListener('blur', () => autoSaveAll());
document.addEventListener('visibilitychange', () => { if (document.hidden) autoSaveAll(); });
