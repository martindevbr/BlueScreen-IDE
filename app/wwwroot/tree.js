'use strict';
// ===== O painel Projeto: a árvore de arquivos, a lista de projetos e os ícones dos arquivos. =====
function renderProject() {
  const body = $('#toolBody');
  if (!S.project || S.showProjects) return renderProjectList();
  $('#toolSub').textContent = '';
  $('#toolActions').innerHTML = `<button class="icon-btn" id="tLocate" title="Selecionar arquivo aberto (Alt+F1)">${TI.locate}</button><button class="icon-btn" id="tCollapse" title="Recolher tudo">${TI.collapse}</button><button class="icon-btn" id="tMore" title="Opções">${TI.more}</button>`;
  $('#tLocate').onclick = () => treeLocate();
  $('#tCollapse').onclick = () => { S.treeOpen = new Set(['']); saveTreeOpen(); renderTree(); };
  $('#tMore').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); showMenu({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 }, [
    { label: (S.compact ? '✓ ' : '   ') + 'Compactar pacotes intermediários', action: () => { S.compact = !S.compact; store.set('compact', S.compact); S.tree = {}; renderTree(); } },
    { label: (S.singleClick ? '✓ ' : '   ') + 'Abrir arquivo com um clique', action: () => { S.singleClick = !S.singleClick; store.set('singleClick', S.singleClick); } },
    '-',
    { label: 'Trocar projeto…', icon: I.open, k: 'Alt+P', action: () => quickProject() },
    { label: 'Abrir…', icon: I.open, action: () => openProjectDialog() },
    ...(S.remote ? [] : [{ label: 'Novo projeto…', icon: I.newp, action: () => newProjectDialog() }]),
    { label: 'Lista de projetos', icon: TI.list, action: () => { S.showProjects = true; renderTool(); } },
    { label: 'Fechar projeto', icon: I.x, action: () => closeProject() },
  ], 'Projeto'); };
  body.innerHTML = '<div class="tree" id="treeRoot" tabindex="0" role="tree"></div>';
  bindTree($('#treeRoot'));
  let raf = 0; body.onscroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintTree(); }); };
  renderTree();
}
function renderProjectList() {
  const body = $('#toolBody');
  $('#toolActions').innerHTML = '<div class="seg"><button data-s="1" class="' + (S.sortRecent ? 'on' : '') + '">Recentes</button><button data-s="0" class="' + (S.sortRecent ? '' : 'on') + '">A-Z</button></div>' + (S.project ? `<button class="icon-btn" id="tBack" title="Voltar para a árvore de ${esc(S.project.name)}">${I.x}</button>` : '');
  $('#toolActions').querySelectorAll('button[data-s]').forEach(b => b.onclick = () => { S.sortRecent = b.dataset.s === '1'; store.set('sortRecent', S.sortRecent); renderTool(); });
  $('#tBack')?.addEventListener('click', () => { S.showProjects = false; renderTool(); });
  body.innerHTML = `<div class="rootbar"><input id="rootInput" value="${esc(S.root || '')}" title="Pasta com os projetos" spellcheck="false"><button class="icon-btn" id="rootGo" title="Abrir pasta"><svg class="i" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div>
    <div class="section">Projetos <span class="meta" id="projCount"></span></div><div id="projRows"></div>`;
  $('#rootGo').onclick = () => { S.root = $('#rootInput').value.trim(); loadProjects(); };
  $('#rootInput').addEventListener('keydown', e => e.key === 'Enter' && $('#rootGo').click());
  renderProjectRows();
}
function renderProjectRows() {
  const el = $('#projRows'); if (!el) return;
  $('#projCount').textContent = S.projects.length;
  el.innerHTML = sorted(S.projects, false).map(p => {
    const s = p.summary; const d = s && s.dirty;
    return `<div class="row ${S.project && S.project.path === p.path ? 'sel' : ''}" data-p="${esc(p.path)}" title="${esc(p.path)}">
      ${TI.module}<span class="name">${esc(p.name)}</span>
      <span class="meta">${d ? `<span class="dot" title="${d} alterações locais"></span>${d}` : ''}<span title="última alteração na pasta">${ago(p.mtime)}</span>${p.vcs ? `<span class="pill ${p.vcs}">${p.vcs}</span>` : ''}</span></div>`;
  }).join('') || '<div class="empty">Nenhuma pasta aqui.</div>';
  el.querySelectorAll('.row').forEach(r => { r.onclick = () => selectProject(r.dataset.p); r.oncontextmenu = (e) => projectMenu(e, S.projects.find(x => x.path === r.dataset.p)); });
}

// ===== Árvore do projeto (Project View do IntelliJ) =====
// Clique seleciona; duplo clique ou Enter abre. Setas navegam; esquerda/direita fecham e abrem pastas.
const treeKey = () => 'treeOpen:' + S.project.path;
function treeState() {
  if (!S.treeOpen || S.treeOpenFor !== S.project.path) { S.treeOpen = new Set(store.get(treeKey(), [''])); S.treeOpen.add(''); S.treeOpenFor = S.project.path; }
  return S.treeOpen;
}
const saveTreeOpen = () => store.set(treeKey(), [...S.treeOpen].slice(0, 400));
const treeLoading = new Map();
function loadDir(rel) {
  if (S.tree[rel]) return Promise.resolve(S.tree[rel]);
  if (treeLoading.has(rel)) return treeLoading.get(rel);
  const proj = S.project.path;
  const pr = api('tree', { project: proj, dir: rel, compact: S.compact ? '1' : '0', fresh: S.treeFresh && !rel ? '1' : null })
    .then(items => { if (S.project && S.project.path === proj) { S.tree[rel] = items; if (!rel) S.treeFresh = false; } return items; })
    .catch(e => { toast(e.message); if (S.project && S.project.path === proj) S.tree[rel] = []; return []; })
    .finally(() => treeLoading.delete(rel));
  treeLoading.set(rel, pr); return pr;
}
const childPath = (rel, it) => (rel ? rel + '/' : '') + (it.sub || it.name);
function treeRows() {
  const open = treeState(); const rows = [{ p: '', root: true, depth: 0, dir: true }]; const pending = [];
  const walk = (rel, depth) => {
    const items = S.tree[rel];
    if (!items) { rows.push({ loading: true, depth }); pending.push(rel); return; }
    if (!items.length && rel) rows.push({ empty: true, depth });
    for (const it of items) { const p = childPath(rel, it); rows.push({ it, p, depth, dir: it.dir }); if (it.dir && open.has(p)) walk(p, depth + 1); }
  };
  if (open.has('')) walk('', 1);
  return { rows, pending };
}
// cores e sublinhados: alterações locais (como o IntelliJ) e marcas dos plugins (ul: caminho -> { cls, tip }),
// ex.: um plugin de análise sublinha em ondulado vermelho/amarelo os arquivos e pastas com problemas
function treeMarks() {
  const chg = new Map(), chgDirs = new Set();
  S.workFiles.forEach(c => { chg.set(c.path, c.code); const ps = c.path.split('/'); for (let i = 1; i < ps.length; i++) chgDirs.add(ps.slice(0, i).join('/')); });
  return BS.hooks.apply('tree:marks', { chg, chgDirs, ul: new Map(), unsaved: unsavedPaths() });
}
const CHEV = '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
function treeRowHtml(r, m, i) {
  const pos = `top:${i * TREE_ROW}px;`;
  if (r.loading) return `<div class="trow ghost" style="${pos}--d:${r.depth}"><span class="arrow"></span><span class="spin"></span><span class="name">carregando…</span></div>`;
  if (r.empty) return `<div class="trow ghost" style="${pos}--d:${r.depth}"><span class="arrow"></span><span class="name">vazio</span></div>`;
  const open = r.dir && S.treeOpen.has(r.p); const sel = S.treeSel === r.p;
  if (r.root) return `<div class="trow root ${open ? 'open' : ''} ${sel ? 'sel' : ''}" data-p="" data-dir="1" style="${pos}--d:0"><span class="arrow">${CHEV}</span>${TI.project}<span class="name mod">${esc(S.project.name)}</span><span class="path" title="${esc(S.project.path)}">${esc(S.project.path)}</span></div>`;
  const it = r.it; const code = !r.dir && m.chg.get(r.p); const ul = m.ul.get(r.p);
  const cls = ['name', code ? 'c-' + code : r.dir && m.chgDirs.has(r.p) ? 'c-M' : '', ul ? ul.cls : '', it.name.startsWith('.') ? 'dim' : '', it.module || (r.dir && it.kind === 'module') ? 'mod' : ''].filter(Boolean).join(' ');
  const tip = r.p + (it.kind && KIND_PT[it.kind] ? '  ·  ' + KIND_PT[it.kind] : '') + (it.java ? '  ·  ' + (JAVA_PT[it.java] || it.java) : '') + (ul && ul.tip ? '  ·  ' + ul.tip : '');
  return `<div class="trow ${open ? 'open' : ''} ${sel ? 'sel' : ''} ${m.unsaved.has(r.p) ? 'unsaved' : ''}" data-p="${esc(r.p)}"${r.dir ? ' data-dir="1"' : ''} style="${pos}--d:${r.depth}" title="${esc(tip)}"><span class="arrow">${r.dir ? CHEV : ''}</span>${treeIcon(it)}<span class="${cls}">${esc(it.label || it.name)}</span>${it.vcs ? `<span class="pill ${it.vcs}">${it.vcs}</span>` : ''}</div>`;
}
const KIND_PT = { module: 'módulo', src: 'código-fonte', test: 'testes', res: 'resources', testres: 'resources de teste', web: 'web', package: 'pacote' };
const JAVA_PT = { class: 'classe', abstract: 'classe abstrata', interface: 'interface', enum: 'enum', annotation: 'anotação', record: 'record', exception: 'exceção' };
// Árvore virtualizada: só as linhas visíveis (mais uma margem) ficam no DOM; projetos grandes abrem e rolam sem travar.
const TREE_ROW = 24;
function renderTree() {
  const el = $('#treeRoot'); if (!el || !S.project) return;
  const { rows, pending } = treeRows();
  S.treeRowsAll = rows; S.treeRowsCache = rows.filter(r => !r.loading && !r.empty);
  S.treeMarks = treeMarks();
  el.style.height = rows.length * TREE_ROW + 'px';
  paintTree();
  if (pending.length) Promise.all(pending.map(loadDir)).then(() => renderTree());
}
function paintTree() {
  const el = $('#treeRoot'), body = $('#toolBody'); if (!el || !S.treeRowsAll) return;
  const rows = S.treeRowsAll; const top = Math.max(0, body.scrollTop - el.offsetTop);
  const a = Math.max(0, Math.floor(top / TREE_ROW) - 15), b = Math.min(rows.length, Math.ceil((top + body.clientHeight) / TREE_ROW) + 15);
  let html = ''; for (let i = a; i < b; i++) html += treeRowHtml(rows[i], S.treeMarks, i);
  el.innerHTML = html;
}
const rowOf = (p) => [...document.querySelectorAll('#treeRoot .trow[data-p]')].find(r => r.dataset.p === p);
function treeSelect(p, scroll) {
  S.treeSel = p;
  if (scroll && S.treeRowsAll) {
    const i = S.treeRowsAll.findIndex(r => r.p === p && !r.loading && !r.empty); const body = $('#toolBody'); const el = $('#treeRoot');
    if (i >= 0 && body && el) {
      const y = el.offsetTop + i * TREE_ROW;
      if (scroll === 'center') body.scrollTop = y - body.clientHeight / 2;
      else if (y < body.scrollTop) body.scrollTop = y;
      else if (y + TREE_ROW > body.scrollTop + body.clientHeight) body.scrollTop = y + TREE_ROW - body.clientHeight;
      paintTree(); return;
    }
  }
  document.querySelectorAll('#treeRoot .trow.sel').forEach(r => r.classList.remove('sel'));
  rowOf(p)?.classList.add('sel');
}
function treeToggle(p, force) {
  treeState(); const open = force != null ? force : !S.treeOpen.has(p);
  if (open) S.treeOpen.add(p); else S.treeOpen.delete(p);
  saveTreeOpen(); renderTree();
}
function treeActivate(p) {
  const r = S.treeRowsCache.find(x => x.p === p); if (!r) return;
  if (r.dir) treeToggle(p); else openFile(p, 'editor');
}
function bindTree(el) {
  const rowFrom = (e) => { const r = e.target.closest('.trow[data-p]'); return r && !r.classList.contains('ghost') ? r : null; };
  el.onclick = (e) => {
    const row = rowFrom(e); if (!row) return; const p = row.dataset.p;
    treeSelect(p); el.focus({ preventScroll: true });
    // pasta: todo clique abre/fecha, por mais rápido que venha; "Abrir arquivo com um clique" vale só para arquivos
    if (row.dataset.dir) treeToggle(p);
    else if (S.singleClick || lastPointer === 'touch') treeActivate(p); // no toque não há duplo clique
  };
  el.ondblclick = (e) => { const row = rowFrom(e); if (!row || row.dataset.dir || S.singleClick) return; treeActivate(row.dataset.p); };
  el.oncontextmenu = (e) => {
    const row = rowFrom(e); if (!row) return; const p = row.dataset.p; treeSelect(p);
    if (!p) return projectMenu(e, S.project);
    const r = S.treeRowsCache.find(x => x.p === p);
    fileMenu(e, p, !!row.dataset.dir, r && r.it && r.it.vcs);
  };
  el.onkeydown = (e) => {
    const rows = S.treeRowsCache; if (!rows || !rows.length) return;
    let i = rows.findIndex(r => r.p === S.treeSel); const cur = rows[i];
    const go = (j) => { if (rows[j]) treeSelect(rows[j].p, true); };
    if (e.key === 'ArrowDown') go(i < 0 ? 0 : Math.min(rows.length - 1, i + 1));
    else if (e.key === 'ArrowUp') go(i < 0 ? 0 : Math.max(0, i - 1));
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(rows.length - 1);
    else if (e.key === 'ArrowRight' && cur && cur.dir) { if (!S.treeOpen.has(cur.p)) treeToggle(cur.p, true); else go(i + 1); }
    else if (e.key === 'ArrowLeft' && cur) {
      if (cur.dir && S.treeOpen.has(cur.p)) treeToggle(cur.p, false);
      else { for (let j = i - 1; j >= 0; j--) if (rows[j].depth < cur.depth) { go(j); break; } }
    }
    else if ((e.key === 'Enter' || e.key === 'F4') && cur) treeActivate(cur.p);
    else if (e.key === 'Delete' && cur && cur.p && !S.remote) deletePath(cur.p, !!cur.dir);
    else if ((e.key === 'F2' || (e.key === 'F6' && e.shiftKey)) && cur && cur.p && !S.remote) renamePath(cur.p, !!cur.dir);
    else return;
    e.preventDefault();
  };
}
// abre a árvore até uma pasta (trilha do editor)
async function treeReveal(target) {
  if (!S.project) return; treeState(); S.showProjects = false;
  if (target) {
    let rel = '';
    for (let i = 0; i < 60; i++) {
      const items = await loadDir(rel);
      const hit = items.find(it => { const p = childPath(rel, it); return p === target || (it.dir && (target.startsWith(p + '/') || p.startsWith(target + '/'))); });
      if (!hit) break;
      const p = childPath(rel, hit); S.treeOpen.add(p);
      // pasta no meio de uma cadeia compactada (a/b/c): seleciona a linha agrupada
      if (p !== target && p.startsWith(target + '/')) { target = p; break; }
      if (p === target) break; rel = p;
    }
  }
  saveTreeOpen(); S.treeSel = target;
  if (S.tool !== 'project' || $('#app').classList.contains('no-tool')) openTool('project'); else renderTree();
  treeSelect(target, 'center'); $('#treeRoot')?.focus({ preventScroll: true });
}
// "Select Opened File" do IntelliJ: abre as pastas até o arquivo da aba ativa e seleciona
async function treeLocate() {
  if (!S.project) return;
  if (!S.active || S.active.project !== S.project.path) return toast('Nenhum arquivo deste projeto aberto');
  const target = S.active.path; treeState(); S.showProjects = false;
  let rel = '';
  for (let i = 0; i < 60; i++) {
    const items = await loadDir(rel);
    const hit = items.find(it => { const p = childPath(rel, it); return p === target || (it.dir && target.startsWith(p + '/')); });
    if (!hit) break;
    const p = childPath(rel, hit); if (p === target) break;
    S.treeOpen.add(p); rel = p;
  }
  saveTreeOpen(); S.treeSel = target;
  if (S.tool !== 'project' || $('#app').classList.contains('no-tool')) openTool('project'); else renderTree();
  treeSelect(target, 'center'); $('#treeRoot')?.focus({ preventScroll: true });
}

// ===== Ícones da árvore (traço fino, cores do IntelliJ New UI) =====
const FOLDER = 'M1.5 4a1 1 0 0 1 1-1h3.3l1.5 1.6h6.2a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z';
const tsvg = (b, t) => `<svg class="ti" viewBox="0 0 16 16"${t ? ` aria-label="${t}"` : ''}>${b}</svg>`;
const fold = (c, fill) => `<path d="${FOLDER}" fill="${fill ? c : 'none'}" fill-opacity="${fill ? .22 : 0}" stroke="${c}" stroke-width="1.1" stroke-linejoin="round"/>`;
const TI = {
  dir: tsvg(fold('var(--ico)')),
  package: tsvg(fold('var(--ico)') + '<circle cx="8" cy="8.6" r="1.6" fill="var(--ico)"/>'),
  module: tsvg(fold('var(--ico)') + '<rect x="9.3" y="8.3" width="4.4" height="4.4" rx=".8" fill="var(--ico-src)"/>'),
  project: tsvg(fold('var(--ico-src)', true) + '<rect x="9.3" y="8.3" width="4.4" height="4.4" rx=".8" fill="var(--ico-src)"/>'),
  src: tsvg(fold('var(--ico-src)', true)),
  test: tsvg(fold('var(--ico-test)', true)),
  res: tsvg(fold('var(--ico-res)') + '<path d="M4.5 8h7M4.5 10.3h7" stroke="var(--ico-res)" stroke-width="1.1"/>'),
  testres: tsvg(fold('var(--ico-test)') + '<path d="M4.5 8h7M4.5 10.3h7" stroke="var(--ico-test)" stroke-width="1.1"/>'),
  web: tsvg(fold('var(--ico-web)') + '<circle cx="8" cy="8.7" r="2.4" fill="none" stroke="var(--ico-web)" stroke-width="1"/><path d="M5.6 8.7h4.8" stroke="var(--ico-web)" stroke-width=".9"/>'),
  locate: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  collapse: '<svg class="i" viewBox="0 0 24 24"><path d="M7 4l5 5 5-5M7 20l5-5 5 5"/></svg>',
  more: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
};
const JAVA_IC = { class: ['C', 'var(--j-class)'], abstract: ['C', 'var(--j-class)'], exception: ['C', 'var(--j-exc)'], interface: ['I', 'var(--j-int)'], enum: ['E', 'var(--j-enum)'], annotation: ['@', 'var(--j-int)'], record: ['R', 'var(--j-class)'] };
const FILE_IC = [
  [/^pom\.xml$/i, 'm', 'var(--j-exc)'], [/\.(xml|xsd|wsdl|xsl|xslt|tld|jrxml|xmi|dtd)$/i, '<>', 'var(--ico-res)'], [/\.(jsp|jspf|jsf|xhtml|html?|vue|ftl|vm)$/i, '<>', 'var(--j-exc)'],
  [/\.(js|mjs|cjs|jsx)$/i, 'JS', '#C9A227'], [/\.tsx?$/i, 'TS', 'var(--ico-src)'], [/\.(css|scss|less|sass)$/i, '#', 'var(--j-enum)'], [/\.json$/i, '{}', 'var(--ico-res)'],
  [/\.(properties|ya?ml|ini|toml|conf|cfg|env|factorypath|classpath|project|prefs|editorconfig|gitignore)$|^\.?(classpath|project|gitignore)$/i, '≡', 'var(--ico)'],
  [/\.(md|markdown|txt|adoc|log)$/i, '¶', 'var(--ico-src)'], [/\.sql$/i, 'DB', 'var(--ico-web)'], [/\.(sh|bat|cmd|ps1|vbs)$/i, '>_', 'var(--ico-test)'],
  [/\.(jar|war|ear|zip|gz|tar|7z|rar)$/i, '▤', 'var(--ico)'], [/\.(png|jpe?g|gif|svg|ico|webp|bmp)$/i, '◆', 'var(--ico-web)'], [/\.(java|kt|groovy|scala|class)$/i, 'J', 'var(--ico-res)'],
];
function treeIcon(it) {
  if (it.dir) return TI[it.kind] || TI.dir;
  if (it.java) {
    const [l, c] = JAVA_IC[it.java] || JAVA_IC.class;
    return tsvg(`<circle cx="8" cy="8" r="6.3" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="1.1"${it.java === 'abstract' ? ' stroke-dasharray="2.2 1.6"' : ''}/><text x="8" y="10.9" text-anchor="middle" font-size="8.2" font-weight="700" fill="${c}" font-family="Inter,Segoe UI,sans-serif">${l}</text>${it.test ? '<circle cx="13" cy="13" r="2.4" fill="var(--ico-test)"/>' : ''}`, it.java);
  }
  const f = FILE_IC.find(([re]) => re.test(it.name));
  const doc = '<path d="M3.5 1.5h5.6l3.4 3.4v9.6h-9z" fill="none" stroke="var(--ico)" stroke-width="1.05" stroke-linejoin="round"/><path d="M9 1.6v3.4h3.4" fill="none" stroke="var(--ico)" stroke-width="1.05"/>';
  if (!f) return tsvg(doc);
  const [, l, c] = f;
  return tsvg(doc + `<text x="8" y="12.6" text-anchor="middle" font-size="${l.length > 1 ? 5.4 : 6.6}" font-weight="800" fill="${c}" font-family="Inter,Segoe UI,sans-serif">${esc(l)}</text>`);
}

// Alterações, Histórico, Comparar e "quem mudou esta linha": vcs.js
