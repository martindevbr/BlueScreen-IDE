'use strict';
// ===== Tela do projeto (sem abas abertas) =====
// Coluna principal: o README do projeto (Markdown renderizado) ou, sem README, uma visão geral nativa (linguagens,
// sistemas de build, arquivos recentes). Coluna da direita: alterações, último commit, histórico e os cards dos
// plugins (BS.dashboard.card), que continuam com o mesmo contrato.
const LANG_COLOR = { Java: '#C9853B', Kotlin: '#A97BFF', Scala: '#DC322F', Groovy: '#4298B8', JavaScript: '#E8C547', TypeScript: '#3B82C4', Vue: '#41B883', HTML: '#E34C26', JSP: '#D9734E', CSS: '#7C5BC0', Sass: '#C6538C', Python: '#3572A5', Ruby: '#B8312F', PHP: '#7A86B8', Go: '#00ADD8', Rust: '#DEA584', C: '#7C8794', 'C++': '#F34B7D', 'C#': '#3FA34D', 'F#': '#B845FC', Swift: '#F05138', Dart: '#00B4AB', SQL: '#E38C00', Shell: '#89E051', PowerShell: '#4F8CC9', XML: '#0060AC', JSON: '#8A8F98', YAML: '#CB171E', Docs: '#5B7FA6', Elixir: '#6E4A7E', Haskell: '#5E5086', Lua: '#3D5CA8', Terraform: '#7B42BC' };
function loadOverview(force) {
  if (!S.project) return;
  const proj = S.project.path;
  if (!force && S.overview && S.overview.for === proj) return;
  if (!force && S.overviewLoading === proj) return;
  S.overviewLoading = proj;
  api('overview', { project: proj }).then(o => { if (S.project && S.project.path === proj) { S.overview = { ...o, for: proj }; renderDashboard(); } })
    .catch(e => { if (S.project && S.project.path === proj) { S.overview = { for: proj, error: e.message }; renderDashboard(); } })
    .finally(() => { if (S.overviewLoading === proj) S.overviewLoading = null; });
}
const fmtBytes = (n) => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
function langBar(langs) {
  const tot = langs.reduce((a, l) => a + l.bytes, 0) || 1;
  return `<div class="lbar">${langs.map(l => `<i style="flex:${l.bytes};background:${LANG_COLOR[l.name] || 'var(--muted)'}" title="${esc(l.name)} · ${(l.bytes * 100 / tot).toFixed(1)}%"></i>`).join('')}</div>
    <div class="llist">${langs.map(l => `<span><i style="background:${LANG_COLOR[l.name] || 'var(--muted)'}"></i>${esc(l.name)}<em>${(l.bytes * 100 / tot).toFixed(l.bytes * 100 / tot < 10 ? 1 : 0)}%</em></span>`).join('')}</div>`;
}
// README em Markdown: renderiza, limpa o HTML e liga imagens e links relativos ao projeto
function renderReadme(el, o) {
  el.innerHTML = window.DOMPurify ? DOMPurify.sanitize(window.marked ? marked.parse(o.readme.text, { gfm: true, breaks: false }) : `<pre>${esc(o.readme.text)}</pre>`, { ADD_ATTR: ['target'] }) : esc(o.readme.text);
  mdBind(el, el, '', S.project.path);
}
// HTML já renderizado de Markdown (el, dentro de scope): imagens e links relativos à pasta dir do projeto,
// âncoras rolam dentro de scope e blocos de código ganham as cores do editor
function mdBind(el, scope, dir, project) {
  const raw = (rel) => door.url('/api/raw?project=' + encodeURIComponent(project) + '&file=' + encodeURIComponent(rel));
  const isLocal = (u) => u && !/^([a-z]+:|\/\/|#|data:)/i.test(u);
  const dec = (u) => { try { return decodeURIComponent(u); } catch { return u; } }; // "100%.png" não derruba a tela
  const resolve = (u) => { const parts = (dir ? dir.split('/') : []); for (const seg of u.replace(/^\.\//, '').split(/[?#]/)[0].split('/')) { if (seg === '..') parts.pop(); else if (seg && seg !== '.') parts.push(seg); } return parts.join('/'); };
  el.querySelectorAll('img').forEach(img => { const s = img.getAttribute('src'); if (isLocal(s)) img.src = raw(dec(resolve(s))); img.loading = 'lazy'; });
  el.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    if (h.startsWith('#')) { a.onclick = (e) => { e.preventDefault(); const t = scope.querySelector('#' + CSS.escape(h.slice(1))) || [...scope.querySelectorAll('h1,h2,h3,h4')].find(x => x.textContent.trim().toLowerCase().replace(/\s+/g, '-') === h.slice(1).toLowerCase()); t?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; }
    else if (isLocal(h)) { a.onclick = (e) => { e.preventDefault(); openFile(dec(resolve(h)), 'editor'); }; a.title = 'Abrir no editor'; }
    else a.target = '_blank';
  });
  // blocos de código com as cores do editor
  if (monaco) el.querySelectorAll('pre > code').forEach(c => {
    const m = /language-([\w+-]+)/.exec(c.className); const lang = m && (LANG[m[1].toLowerCase()] || m[1].toLowerCase());
    if (!lang) return;
    monaco.editor.colorize(c.textContent, lang, {}).then(h => { c.innerHTML = h; c.classList.add('colorized'); }).catch(() => {});
  });
}
function renderDashboard() {
  const dash = $('#dash'); if (!dash) return;
  renderBare();
  if (!S.project || S.active) { dash.hidden = true; return; }
  dash.hidden = false;
  loadOverview();
  const p = S.project, s = S.summary || p.summary; const last = s && s.last; const o = S.overview && S.overview.for === p.path ? S.overview : null;
  const chgRow = (c, cls) => `<div class="row chg ${cls || ''}" data-p="${esc(c.path)}" title="${esc(c.path)}"><span class="st ${esc(c.code)}">${esc(c.code)}</span><span class="name c-${esc(c.code)}">${esc(c.path.split('/').pop())}</span><span class="meta">${statHtml(c)}</span></div>`;
  const tot = (fs) => fs.reduce((a, c) => ({ add: a.add + (c.add || 0), del: a.del + (c.del || 0) }), { add: 0, del: 0 });
  // coluna da direita: Git/SVN do núcleo + cards dos plugins
  const core = [
    { id: 'changes', order: 10, html: `<div class="t">${I.local}Alterações locais<span class="meta">${statHtml(tot(S.workFiles))}<span class="cnt">${S.workFiles.length}</span></span></div>
        ${p.vcs ? (S.workFiles.slice(0, 6).map(f => chgRow(f)).join('') || '<div class="empty">Nada pendente.</div>') + (S.workFiles.length > 6 ? `<a data-go="changes" data-mode="working" class="more">ver todas (${S.workFiles.length})</a>` : '') : '<div class="empty">Sem Git nem SVN nesta pasta.</div>'}` },
    ...(p.vcs ? [{ id: 'commit', order: 20, html: `<div class="t">${I.commit}Último commit<span class="meta">${last ? `<code>${esc(last.hash)}</code><span>${esc(last.when)}</span>` : ''}</span></div>
        ${last ? `<div class="subj" title="${esc(last.subject)}">${esc(last.subject)}</div><div class="m"><span>${esc(last.author)}</span></div>` + S.lastFiles.slice(0, 4).map(f => chgRow(f, 'last')).join('') + (S.lastFiles.length > 4 ? `<a data-go="changes" data-mode="last" class="more">ver todos (${S.lastFiles.length})</a>` : '') : '<div class="empty">Sem commits.</div>'}` },
      { id: 'history', order: 30, html: `<div class="t">${I.hist}Histórico<span class="meta"><a data-go="changes" data-mode="last">ver tudo</a></span></div>
        ${S.log.slice(0, 5).map(cm => `<div class="row" data-rev="${esc(cm.id)}" title="${esc(cm.subject)}"><span class="name" style="flex:1">${esc(cm.subject)}</span><span class="meta"><span>${esc(cm.when)}</span></span></div>`).join('') || '<div class="empty">Sem histórico.</div>'}` }] : []),
  ];
  const plug = BS.dashboard.cards.map(c => { let html = ''; try { html = c.html() || ''; } catch (e) { console.error(e); html = `<div class="errbox"><b>Card ${esc(c.id)} falhou.</b><div>${esc(e.message)}</div></div>`; } return { ...c, html, plugin: true }; }).filter(c => c.html);
  const cards = [...core, ...plug].sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  // coluna principal: README ou visão geral nativa
  let main;
  if (!o) main = '<div class="ovload"><span class="spin"></span> Lendo o projeto…</div>';
  else if (o.readme && o.readme.text && o.readme.text.trim()) main = `<div class="mdbar">${I.open}<span>${esc(o.readme.file)}</span><a id="mdOpen">editar</a></div><article class="md" id="readme"></article>`;
  else {
    const sys = o.systems || [];
    const rec = seRecent().slice(0, 8);
    main = `<div class="ov">
      <section><h2>${esc(p.name)}</h2><p class="lead">${o.files} arquivos · ${fmtBytes(o.bytes || 0)}${o.languages && o.languages.length ? ' · principalmente ' + esc(o.languages[0].name) : ''}. Este projeto não tem README.md; <a id="ovNewReadme">criar um</a> deixa esta tela com a descrição do projeto.</p></section>
      ${o.languages && o.languages.length ? `<section><h3>Linguagens</h3>${langBar(o.languages)}</section>` : ''}
      <section><h3>Build</h3>${sys.length ? `<div class="ovsys">${sys.map(x => `<button class="ovs ${x.available ? '' : 'missing'}" data-go="build" title="${esc(x.note || x.file)}"><b>${esc(x.name)}</b><span>${esc(x.file || '')}</span>${x.available ? '' : `<em>sem ${esc(x.tool)}</em>`}</button>`).join('')}</div>` : '<p class="muted">Nenhum sistema de build reconhecido. Arquivos soltos podem ser executados com <kbd>Ctrl+Shift+F10</kbd>.</p>'}</section>
      <section><h3>Comece por aqui</h3><div class="ovgo">
        <button class="chip" data-act="files">${SEARCH_ICO}Abrir arquivo</button>
        <button class="chip" data-act="text">${SEARCH_ICO}Buscar texto</button>
        ${p.vcs ? `<button class="chip" data-go="changes">${I.changes}Alterações</button>` : ''}
        <button class="chip" data-go="build">${I.pkg}Build</button></div></section>
      ${rec.length ? `<section><h3>Abertos recentemente</h3>${rec.map(r => `<div class="row" data-open="${esc(r)}" title="${esc(r)}">${treeIcon({ name: r.split('/').pop() })}<span class="name">${esc(r.split('/').pop())}</span><span class="meta">${esc(r.includes('/') ? r.slice(0, r.lastIndexOf('/')) : '')}</span></div>`).join('')}</section>` : ''}
    </div>`;
  }
  const acts = [{ label: 'Alterações', icon: I.diff, go: 'changes', title: 'Alt+2' }, { label: 'Build', icon: I.pkg, go: 'build', title: 'Alt+6' }, ...BS.dashboard.actions];
  dash.innerHTML = `
    <div class="hd">${TI.project}<h1>${esc(p.name)}</h1>${p.vcs ? `<span class="pill ${p.vcs}">${p.vcs}</span>` : ''}${s && s.branch ? `<span class="br">${esc(s.branch)}</span>` : ''}<span class="path" title="${esc(p.path)}">${esc(p.path)}</span>
      <div class="acts">${acts.map(a => `<button class="chip" data-go="${esc(a.go)}" title="${esc(a.title || '')}">${a.icon || ''}${esc(a.label)}</button>`).join('')}<button class="icon-btn" id="dashRefresh" title="Atualizar (F5)">${I.refresh}</button></div></div>
    <div class="pgrid"><div class="pmain">${main}</div>
      <aside class="prail">${cards.map(c => `<div class="dcard ${c.plugin ? 'plugin' : ''}" data-card="${esc(c.id)}">${c.html}</div>`).join('')}
        ${o && o.readme && o.languages && o.languages.length ? `<div class="dcard"><div class="t">${I.local}Linguagens<span class="meta">${o.files} arquivos</span></div>${langBar(o.languages.slice(0, 6))}</div>` : ''}</aside></div>`;
  if (o && o.readme && o.readme.text && o.readme.text.trim()) { renderReadme($('#readme'), o); $('#mdOpen').onclick = () => openFile(o.readme.file, 'editor'); }
  $('#ovNewReadme')?.addEventListener('click', async () => {
    try { await api('file', { project: p.path, file: 'README.md' }, { method: 'PUT', body: `# ${p.name}\n\nO que é este projeto, como rodar e onde mexer.\n` }); S.overview = null; await openFile('README.md', 'editor'); } catch (e) { toast(e.message); }
  });
  dash.querySelectorAll('[data-go]').forEach(el => el.onclick = async () => { const m = el.dataset.mode; if (m && S.changeMode !== m) { S.changeMode = m; S.rev = null; store.set('changeMode', m); await refreshProject(); } openTool(el.dataset.go); });
  dash.querySelectorAll('[data-act]').forEach(el => el.onclick = () => openSearch(el.dataset.act));
  dash.querySelectorAll('[data-open]').forEach(el => el.onclick = () => openFile(el.dataset.open, 'editor'));
  $('#dashRefresh').onclick = () => refreshAll();
  dash.querySelectorAll('.prail .row.chg').forEach(r => r.onclick = async () => { const m = r.classList.contains('last') ? 'last' : 'working'; if (S.changeMode !== m || S.rev) { S.changeMode = m; S.rev = null; store.set('changeMode', m); await refreshProject(); } openFile(r.dataset.p, 'diff'); });
  dash.querySelectorAll('.prail .row[data-rev]').forEach(r => r.onclick = () => goCommit(S.log.findIndex(c => c.id === r.dataset.rev)));
  for (const c of cards) if (c.bind) { const el = dash.querySelector(`[data-card="${c.id}"]`); try { if (el) c.bind(el); } catch (e) { console.error(e); } }
  BS.hooks.run('dashboard:render', dash);
}
