'use strict';
// ===== O menu de um arquivo, renomear, excluir e o menu das abas. =====
function fileMenu(e, rel, isDir, vcsSub) {
  const chg = S.changes.find(c => c.path === rel);
  showMenu(e, BS.hooks.apply('menu:file', [
    ...(vcsSub ? [{ label: 'Abrir como projeto (' + vcsSub + ')', icon: I.open, action: () => selectProject(absPath(rel)) }, '-'] : []),
    ...(isDir ? [] : [{ label: 'Abrir', icon: I.edit, action: () => openFile(rel, 'editor') }]),
    ...(!isDir && S.project.vcs ? [
      { label: 'Diff local', icon: I.local, action: async () => { if (S.changeMode !== 'working') { S.changeMode = 'working'; S.rev = null; store.set('changeMode', 'working'); await refreshProject(); } openFile(rel, 'diff'); } },
      { label: 'Diff do último commit', icon: I.commit, action: async () => { S.changeMode = 'last'; S.rev = null; store.set('changeMode', 'last'); await refreshProject(); openFile(rel, 'diff'); } },
    ] : []),
    ...(!isDir ? [{ label: 'Lint', icon: I.lint, action: async () => { await openFile(rel, 'editor'); runLint(); } }] : []),
    '-',
    { label: 'Mostrar no Explorer', icon: I.explorer, action: () => reveal(absPath(rel)) },
    { label: 'Copiar caminho', icon: I.copy, action: () => copyText(absPath(rel)) },
    { label: 'Copiar caminho relativo', icon: I.copy, action: () => copyText(rel) },
    ...(S.remote ? [] : ['-', { label: 'Renomear…', icon: I.edit, k: 'F2', action: () => renamePath(rel, isDir) }, { label: 'Excluir…', icon: I.x, k: 'Delete', action: () => deletePath(rel, isDir) }]),
  ], { rel, isDir, chg }), rel + (chg ? `  ·  ${chg.code}` : ''));
}
// Renomear (F2 / Shift+F6): mesmo lugar, nome novo. Salva antes o que estiver aberto e alterado dentro, e as abas
// passam a apontar para o caminho novo. Java/Kotlin: com a classe de mesmo nome do arquivo, renomeia também a classe
// (e o nome dela nesse arquivo), como o IntelliJ.
const BAD_NAME = /[\\/:*?"<>|\x00-\x1f]|^\.{1,2}$|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
function renamePath(rel, isDir) {
  if (!S.project || !rel || S.remote) return;
  const name = rel.split('/').pop(), parent = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
  const dot = isDir ? -1 : name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : '';
  const cls = !isDir && /^\.(java|kt|kts|groovy|scala|cs)$/i.test(ext) && /^[A-Za-z_$][\w$]*$/.test(stem) ? stem : null;
  dialog('renDlg', `<div class="dlg-hd"><span class="dlg-ic">${I.edit}</span><div><h3>Renomear ${isDir ? 'a pasta' : 'o arquivo'}</h3><p>${esc(rel)}</p></div></div>
    <label class="fld">Nome novo<input id="renIn" spellcheck="false" autocomplete="off" value="${esc(name)}"></label>
    ${cls ? `<label class="chk" id="renClsRow" hidden><input type="checkbox" id="renCls" checked> Renomear também a classe <code>${esc(cls)}</code> neste arquivo</label>` : ''}
    <div class="err" id="renErr"></div>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" id="renOk">Renomear</button></div>`, (el) => {
    const inp = $('#renIn'), ok = $('#renOk'), err = $('#renErr');
    inp.focus(); inp.setSelectionRange(0, stem.length); // como o IntelliJ: seleciona o nome, sem a extensão
    const check = () => {
      const v = inp.value.trim();
      const msg = !v ? 'Digite o nome.' : BAD_NAME.test(v) ? 'Nome inválido no Windows (sem \\ / : * ? " < > | e sem terminar em ponto ou espaço).' : '';
      err.textContent = msg; ok.disabled = !!msg || v === name;
      // a classe só acompanha quando o nome novo também é um nome de classe com a mesma extensão
      const row = $('#renClsRow'); if (row) { const ns = v.slice(0, v.length - ext.length); row.hidden = !(v.endsWith(ext) && ns !== stem && /^[A-Za-z_$][\w$]*$/.test(ns)); }
      return !msg;
    };
    inp.oninput = check; check();
    inp.onkeydown = (e) => { if (e.key === 'Enter' && !ok.disabled) ok.click(); };
    ok.onclick = async () => {
      if (!check()) return;
      const newName = inp.value.trim(); if (newName === name) { el.hidden = true; return; }
      const to = parent ? parent + '/' + newName : newName;
      const inside = (t) => t.project === S.project.path && (t.path === rel || (isDir && t.path.startsWith(rel + '/')));
      const moved = (p) => p === rel ? to : to + p.slice(rel.length);
      ok.disabled = true; err.textContent = '';
      // o que está aberto e alterado lá dentro vai para o disco antes (senão salvar depois recriaria o caminho velho)
      for (const t of S.tabs.filter(t => inside(t) && t.dirty)) { await saveTab(t); if (t.dirty) { err.textContent = `Não deu para salvar ${t.path.split('/').pop()}; renomeação cancelada.`; ok.disabled = false; return; } }
      try { await api('file/move', { project: S.project.path }, { method: 'POST', body: JSON.stringify({ from: rel, to }) }); }
      catch (e) { err.textContent = e.message; ok.disabled = false; return; }
      el.hidden = true;
      // a classe de mesmo nome dentro do arquivo (Foo.java -> Bar.java: class Foo -> class Bar, new Foo() -> new Bar())
      const newStem = newName.slice(0, newName.length - ext.length);
      const renCls = cls && $('#renCls') && $('#renCls').checked && !$('#renClsRow').hidden;
      if (renCls) {
        try {
          const f = await api('file', { project: S.project.path, file: to });
          const re = new RegExp(`(?<![\\w$.])${cls.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
          if (!f.binary && re.test(f.content)) await api('file', { project: S.project.path, file: to, encoding: f.encoding !== 'utf-8' ? f.encoding : null, bom: f.bom ? 1 : null }, { method: 'PUT', body: f.content.replace(re, newStem) });
        } catch (e) { toast('A classe não foi renomeada: ' + e.message); }
      }
      // abas: reabre no caminho novo, mantendo a ativa por último (e a posição do cursor nela)
      const open = S.tabs.filter(inside).map(t => ({ path: moved(t.path), mode: t.mode === 'diff' ? 'diff' : 'editor', active: S.active === t }));
      const view = open.some(o => o.active) && editor ? editor.saveViewState() : null;
      S.tabs.filter(inside).forEach(t => { t.dirty = false; t.gone = true; closeTab(t); });
      // árvore: pastas abertas e seleção acompanham o nome novo
      const out = (p) => p === rel || p.startsWith(rel + '/');
      for (const p of [...S.treeOpen]) if (out(p)) { S.treeOpen.delete(p); S.treeOpen.add(moved(p)); }
      saveTreeOpen();
      for (const k of Object.keys(S.tree)) if (k === parent || out(k) || !k || parent.startsWith(k + '/')) delete S.tree[k];
      S.treeSel = to;
      await refreshProject();
      for (const o of [...open.filter(o => !o.active), ...open.filter(o => o.active)]) await openFile(o.path, o.mode);
      if (view && editor) editor.restoreViewState(view);
      treeSelect(to, true);
      toast(`${name} → ${newName}${renCls ? ` (classe ${cls} → ${newStem})` : ''}`, 'ok');
      BS.hooks.run('file:rename', rel, to, isDir);
    };
  });
}
// Excluir (como o IntelliJ): confirma e manda para a Lixeira do Windows, então dá para desfazer por lá.
// As abas do que foi excluído fecham sem salvar (salvar recriaria o arquivo).
function deletePath(rel, isDir) {
  if (!S.project || !rel) return;
  const inside = (t) => t.project === S.project.path && (t.path === rel || (isDir && t.path.startsWith(rel + '/')));
  const dirty = S.tabs.filter(t => inside(t) && t.dirty);
  const name = rel.split('/').pop();
  dialog('delDlg', `<div class="dlg-hd"><span class="dlg-ic del">${I.x}</span><div><h3>Excluir ${isDir ? 'a pasta' : 'o arquivo'} "${esc(name)}"?</h3><p>${esc(rel)}</p></div></div>
    <p class="del-msg">${isDir ? 'A pasta e tudo o que está dentro dela vão' : 'O arquivo vai'} para a Lixeira do Windows; dá para restaurar por lá.</p>
    ${dirty.length ? `<p class="del-msg warn">${dirty.length === 1 ? `${esc(dirty[0].path.split('/').pop())} tem alterações não salvas, que serão perdidas.` : `${dirty.length} arquivos abertos têm alterações não salvas, que serão perdidas.`}</p>` : ''}
    <div class="err" id="delErr"></div>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary danger" id="delOk">Excluir</button></div>`, (el) => {
    const ok = $('#delOk'); ok.focus();
    el.onkeydown = (e) => { if (e.key === 'Escape') el.hidden = true; };
    ok.onclick = async () => {
      ok.disabled = true; $('#delErr').textContent = '';
      // a linha que fica selecionada depois: a seguinte (ou a anterior) que não está dentro do que sai
      const rows = S.treeRowsCache || [], at = rows.findIndex(r => r.p === rel);
      const out = (p) => p === rel || p.startsWith(rel + '/');
      const next = rows.slice(at + 1).find(r => !out(r.p)) || rows.slice(0, Math.max(0, at)).reverse().find(r => !out(r.p));
      try { await api('file/delete', { project: S.project.path }, { method: 'POST', body: JSON.stringify({ paths: [rel] }) }); }
      catch (e) { $('#delErr').textContent = e.message; ok.disabled = false; return; }
      el.hidden = true;
      S.tabs.filter(inside).forEach(t => { t.gone = true; t.dirty = false; closeTab(t); });
      const parent = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
      for (const k of Object.keys(S.tree)) if (k === parent || out(k) || !k || parent.startsWith(k + '/')) delete S.tree[k];
      for (const p of [...S.treeOpen]) if (out(p)) S.treeOpen.delete(p);
      if (S.treeSel && out(S.treeSel)) S.treeSel = next ? next.p : null;
      await refreshProject();
      if (next) treeSelect(next.p, true);
      toast(`${name} foi para a Lixeira`, 'ok');
      BS.hooks.run('file:delete', rel, isDir);
    };
  });
}
function tabMenu(e, t) {
  if (t.pinned) return showMenu(e, [{ label: 'Fechar as outras abas', icon: I.x, action: () => askClose(S.tabs.filter(x => x !== t)) }], t.title + ' · aba fixa do painel');
  if (t.page) return showMenu(e, [{ label: 'Fechar', icon: I.x, k: 'Ctrl+W', action: () => askClose(t) }, { label: 'Fechar outras', action: () => askClose(S.tabs.filter(x => x !== t)) }, { label: 'Fechar todas', action: () => askClose(S.tabs.slice()) }], t.title);
  showMenu(e, BS.hooks.apply('menu:tab', [
    { label: t.mode === 'diff' ? 'Abrir como editor' : 'Ver diff', icon: t.mode === 'diff' ? I.edit : I.diff, action: () => openFile(t.path, t.mode === 'diff' ? 'editor' : 'diff', undefined, undefined, t.project) },
    { label: 'Apresentar', icon: I.present, k: 'F11', action: () => { activate(t); present(true); } },
    '-',
    { label: 'Fechar', icon: I.x, k: 'Ctrl+W', action: () => askClose(t) },
    { label: 'Fechar outras', action: () => askClose(S.tabs.filter(x => x !== t)) },
    { label: 'Fechar todas', action: () => askClose(S.tabs.slice()) },
    '-',
    { label: 'Mostrar no Explorer', icon: I.explorer, action: () => reveal(t.project + '\\' + t.path.replace(/\//g, '\\')) },
    { label: 'Copiar caminho', icon: I.copy, action: () => copyText(t.project + '\\' + t.path.replace(/\//g, '\\')) },
    ...(S.remote || t.project !== S.project?.path ? [] : ['-', { label: 'Renomear arquivo…', icon: I.edit, action: () => renamePath(t.path, false) }, { label: 'Excluir arquivo…', icon: I.x, action: () => deletePath(t.path, false) }]),
  ], t), t.path);
}
