'use strict';
// ===== Search Everywhere (Shift duas vezes, como no IntelliJ) =====
// Abas: Tudo, Classes, Arquivos, Texto, Ações. Classes e arquivos usam CamelHumps ("PaCo" acha ParcelasController),
// "Nome:120" vai direto para a linha, "pacote.Classe" e "pasta/arquivo" filtram pelo caminho.
const SE_TABS = [['all', 'Tudo'], ['classes', 'Classes'], ['files', 'Arquivos'], ['text', 'Texto'], ['actions', 'Ações']];
const SE = { tab: 'all', q: '', sel: 0, items: [], index: null, indexFor: null, text: null, textQ: null, textTimer: null, case: store.get('seCase', false), regex: store.get('seRegex', false), seq: 0 };
async function seIndex(fresh) {
  if (!S.project) return [];
  if (SE.index && SE.indexFor === S.project.path && !fresh) return SE.index;
  const proj = S.project.path;
  if (SE.loading?.proj === proj && !fresh) return SE.loading.pr;
  // meta=1: { files, truncated, limit } (sem ele a rota devolve só a lista, o formato que os plugins usam)
  const pr = api('index', { project: proj, fresh: fresh ? '1' : null, meta: '1' }).catch(() => []).then(r => {
    const idx = Array.isArray(r) ? r : (r.files || []);
    if (S.project?.path === proj) { SE.index = idx; SE.indexFor = proj; SE.indexCut = !Array.isArray(r) && r.truncated ? r.limit : 0; }
    SE.loading = null; return idx;
  });
  SE.loading = { proj, pr }; return pr;
}
// início de palavra: maiúscula depois de minúscula, letra depois de separador, número depois de letra
function seStarts(s) {
  const st = new Set([0]);
  for (let i = 1; i < s.length; i++) {
    const c = s[i], p = s[i - 1];
    if ((/[A-Z]/.test(c) && !/[A-Z]/.test(p)) || (/[A-Za-z0-9]/.test(c) && !/[A-Za-z0-9]/.test(p)) || (/[0-9]/.test(c) && !/[0-9]/.test(p))) st.add(i);
    if (/[A-Z]/.test(c) && /[A-Z]/.test(p) && /[a-z]/.test(s[i + 1] || '')) st.add(i); // "XMLParser": P é início
  }
  return st;
}
// devolve { score, idx } ou null
function seMatch(q, s) {
  if (!q) return { score: 0, idx: [] };
  const ql = q.toLowerCase().replace(/\s+/g, ''), sl = s.toLowerCase(); if (!ql) return { score: 0, idx: [] };
  const range = (a, n) => Array.from({ length: n }, (_, i) => a + i);
  if (sl === ql) return { score: 4000, idx: range(0, ql.length) };
  if (sl.startsWith(ql)) return { score: 3000 - s.length, idx: range(0, ql.length) };
  const starts = seStarts(s); const idx = []; let steps = 0;
  const rec = (qi, si, cont) => {
    if (qi === ql.length) return true;
    for (let i = si; i < sl.length; i++) {
      if (++steps > 4000) return false;
      if (sl[i] !== ql[qi] || !(starts.has(i) || (cont && i === si))) continue;
      idx.push(i); if (rec(qi + 1, i + 1, true)) return true; idx.pop();
    }
    return false;
  };
  if (/[a-z0-9]/i.test(ql[0]) && rec(0, 0, false)) { const gaps = idx[idx.length - 1] - idx[0] - idx.length; return { score: 2000 - gaps * 4 - s.length, idx: idx.slice() }; }
  const at = sl.indexOf(ql);
  if (at >= 0) return { score: 1000 - at * 2 - s.length, idx: range(at, ql.length) };
  return null;
}
const seHl = (s, idx) => { const set = new Set(idx || []); let out = ''; for (let i = 0; i < s.length; i++) out += set.has(i) ? `<b class="hl">${esc(s[i])}</b>` : esc(s[i]); return out; };
const seThird = (p) => /(\/|^)(vendor|lib|libs|plugins?|node_modules)\/|\.min\.(js|css)$/i.test(p);
function seParse(raw) {
  let q = raw.trim(), line = 0, col = 0;
  const m = /^(.*?)[:#](\d+)(?:[:#](\d+))?$/.exec(q); if (m && m[1]) { q = m[1]; line = +m[2]; col = +(m[3] || 0); }
  let dir = '';
  const sl = q.replace(/\\/g, '/'); if (sl.includes('/')) { dir = sl.slice(0, sl.lastIndexOf('/')).toLowerCase(); q = sl.slice(sl.lastIndexOf('/') + 1); }
  let pkg = ''; if (/^[\w$]+(\.[\w$]+)+$/.test(q) && !/\.(java|jsp|xml|js|ts|css|json|properties|html|sql|md|ya?ml|txt)$/i.test(q)) { pkg = q.slice(0, q.lastIndexOf('.')).toLowerCase(); q = q.slice(q.lastIndexOf('.') + 1); }
  return { q, line, col, dir, pkg };
}
function seRecent() { return S.project ? store.get('recentFiles:' + S.project.path, []) : []; }
function seRemember(p) { if (!S.project) return; const k = 'recentFiles:' + S.project.path; store.set(k, [p, ...store.get(k, []).filter(x => x !== p)].slice(0, 30)); }
function seFind(kind, raw, limit) {
  const idx = SE.index || []; const { q, line, col, dir, pkg } = seParse(raw); const rec = seRecent(); const out = [];
  if (!q && !dir) {
    if (kind === 'files') return rec.map(p => idx.find(f => f.p === p) || { p }).slice(0, limit).map(f => ({ type: 'file', f, nm: fileName(f.p), m: { idx: [] }, recent: true }));
    return [];
  }
  for (const f of idx) {
    if (kind === 'classes' && !f.cls) continue;
    const name = kind === 'classes' ? f.cls : fileName(f.p);
    if (dir && !f.p.toLowerCase().slice(0, f.p.lastIndexOf('/')).includes(dir)) continue;
    if (pkg && !(f.pkg || f.p.replace(/\//g, '.')).toLowerCase().includes(pkg)) continue;
    const m = q ? seMatch(q, name) : { score: 0, idx: [] }; if (!m) continue;
    let score = m.score + (rec.includes(f.p) ? 300 : 0) - (seThird(f.p) ? 400 : 0) - (f.test ? 40 : 0);
    out.push({ type: kind === 'classes' ? 'class' : 'file', f, nm: name, m, score, line, col });
  }
  return out.sort((a, b) => b.score - a.score || a.f.p.length - b.f.p.length).slice(0, limit);
}
function seActions() {
  const A = (label, k, run, icon) => ({ label, k, run, icon });
  return [
    A('Projeto (árvore)', 'Alt+1', () => openTool('project'), I.open), A('Alterações', 'Alt+2', () => openTool('changes'), I.diff), A('Histórico (commits)', 'Alt+3', () => showHistory(), I.hist),
    A('Problemas', 'Alt+4', () => openTool('problems'), I.lint), A('Plugins', 'Alt+7', () => openTool('plugins'), I.plug),
    A('Trocar projeto', 'Alt+P', () => quickProject(), I.open), A('Lista de projetos', '', () => { S.showProjects = true; openTool('project'); }, I.open),
    A('Abrir projeto…', '', () => openProjectDialog(), I.open), ...(S.remote ? [] : [A('Novo projeto…', '', () => newProjectDialog(), I.newp)]), A('Fechar projeto', '', () => closeProject(), I.x),
    A('Selecionar arquivo aberto na árvore', 'Alt+F1', () => treeLocate(), TI.locate), A('Recolher árvore', '', () => { if (!S.project) return; S.treeOpen = new Set(['']); saveTreeOpen(); openTool('project'); }, TI.collapse),
    A('Salvar', 'Ctrl+S', () => save(), I.edit), A('Salvar todos', 'Ctrl+Shift+S', () => saveAll(), I.edit), A('Salvamento automático (liga/desliga)', '', () => setAutoSave(!S.autoSave), I.edit), A('Lint do arquivo', 'Ctrl+Alt+L', () => runLint(), I.lint), A('Lint das alterações', '', () => lintAll(), I.lint), A('Lint do projeto inteiro', '', () => lintProject(), I.lint),
    A('Ver diff / editor do arquivo atual', '', () => $('#btnView').click(), I.diff), A('Diff lado a lado / em linha', '', () => $('#btnInline').click(), I.diff), A('Quebra de linha', '', () => $('#btnWrap').click(), I.edit),
    A('Apresentar (tela cheia)', 'F11', () => present(true), I.present), A('Tema claro / escuro', '', () => BS.appearance?.toggle(), I.edit), A('Modo leve (menos efeitos, para PC fraco): ligar / desligar', '', () => setLite(!isLite()), I.edit),
    A('Atualizar projeto', 'F5', () => refreshAll(), I.refresh), A('Mostrar projeto no Explorer', '', () => S.project && reveal(S.project.path), I.explorer),
    A('Fechar todas as abas', '', () => askClose(S.tabs.slice()), I.x), A('Compactar pacotes intermediários (liga/desliga)', '', () => { S.compact = !S.compact; store.set('compact', S.compact); S.tree = {}; renderTool(); }, I.pkg),
    ...BS.actions.list().map(a => A(a.label, a.k || '', a.run, a.icon)),
  ];
}
function seFindActions(raw, limit) {
  const q = raw.trim(); const all = seActions();
  if (!q) return all.slice(0, limit).map(a => ({ type: 'action', a, m: { idx: [] } }));
  // ações aceitam também subsequência solta ("exaa" acha "Executar o arquivo aberto"), como no Find Action do IntelliJ
  const loose = (t) => { const ql = q.toLowerCase().replace(/\s+/g, ''), tl = t.toLowerCase(); const idx = []; let j = 0; for (let i = 0; i < tl.length && j < ql.length; i++) if (tl[i] === ql[j]) { idx.push(i); j++; } return j === ql.length ? { score: 200 - (idx[idx.length - 1] - idx[0]), idx } : null; };
  return all.map(a => { const m = seMatch(q, a.label) || (a.label.toLowerCase().split(/\s+/).some(w => w.startsWith(q.toLowerCase())) ? { score: 500, idx: [] } : null) || loose(a.label); return m ? { type: 'action', a, m, score: m.score } : null; })
    .filter(Boolean).sort((x, y) => y.score - x.score).slice(0, limit);
}
function seBuild() {
  const q = SE.q; const t = SE.tab; let items = [];
  const sec = (title, list, tab, total) => { if (!list.length) return; items.push({ type: 'sec', title, tab, more: total > list.length ? total - list.length : 0 }); items.push(...list); };
  if (!S.project && (t === 'classes' || t === 'files' || t === 'text')) items.push({ type: 'note', text: 'Abra um projeto para buscar classes, arquivos e texto.' });
  else if (S.project && SE.indexFor !== S.project.path && t !== 'actions' && t !== 'text' && q.trim()) { SE.items = [{ type: 'note', text: 'Indexando o projeto…', spin: true }]; SE.sel = -1; return; }
  if (t === 'all') {
    if (!q.trim()) { sec('Arquivos recentes', seFind('files', '', 12), 'files', 0); sec('Ações', seFindActions('', 6), 'actions', 0); }
    else {
      const c = seFind('classes', q, 60), f = seFind('files', q, 60), a = seFindActions(q, 20);
      const seen = new Set(c.slice(0, 8).map(x => x.f.p)); const f2 = f.filter(x => !seen.has(x.f.p));
      const xs = seExt(q);
      sec('Classes', c.slice(0, 8), 'classes', c.length); sec('Símbolos', seSyms(q).slice(0, 8), 'classes', seSyms(q).length); sec('Classes externas (dependências)', xs.slice(0, 8), 'classes', xs.length); sec('Arquivos', f2.slice(0, 8), 'files', f2.length); sec('Ações', a.slice(0, 5), 'actions', a.length);
      if (S.project) items.push({ type: 'gotext', text: q });
    }
  } else if (t === 'classes') { items = seFind('classes', q, 200); const sy = seSyms(q); if (sy.length) { if (items.length) items.unshift({ type: 'sec', title: 'Classes' }); items.push({ type: 'sec', title: 'Símbolos (servidor de linguagem)' }, ...sy); } const xs = seExt(q); if (xs.length) { if (items.length && items[0].type !== 'sec') items.unshift({ type: 'sec', title: 'Classes' }); items.push({ type: 'sec', title: 'Classes externas (dependências e bibliotecas)' }, ...xs); } }
  else if (t === 'files') { items = seFind('files', q, 200); if (!q.trim() && items.length) items.unshift({ type: 'sec', title: 'Arquivos recentes' }); }
  else if (t === 'actions') items = seFindActions(q, 100);
  else if (t === 'text') {
    if (!q.trim()) items.push({ type: 'note', text: 'Digite para buscar em todos os arquivos do projeto. Aa diferencia maiúsculas; .* usa regex.' });
    else if (SE.text && SE.textQ === seTextKey()) {
      if (SE.text.error) items.push({ type: 'note', text: SE.text.error });
      else { items = SE.text.hits.map(h => ({ type: 'hit', h })); if (SE.text.running) items.push({ type: 'note', text: 'Procurando…', spin: true }); else if (!items.length) items.push({ type: 'note', text: 'Nada encontrado.' }); }
    } else items.push({ type: 'note', text: 'Procurando…', spin: true });
  }
  if (!items.some(x => x.type !== 'sec' && x.type !== 'note') && !items.some(x => x.type === 'note') && q.trim()) items.push({ type: 'note', text: 'Nada encontrado' + (t === 'all' ? '. Tab troca de aba; a aba Texto busca dentro dos arquivos.' : '.') });
  // projeto grande demais: o índice parou no limite e o resto dos arquivos não aparece na busca
  if (SE.indexCut && S.project && SE.indexFor === S.project.path && t !== 'actions' && q.trim()) items.push({ type: 'note', text: `O projeto passa de ${SE.indexCut.toLocaleString('pt-BR')} arquivos: só esses entram na busca, o resto ficou de fora.` });
  SE.items = items;
  const sel = items.findIndex((x, i) => i >= SE.sel && seSelectable(x)); SE.sel = sel >= 0 ? sel : items.findIndex(seSelectable);
}
const seSelectable = (x) => x && x.type !== 'sec' && x.type !== 'note';
const seTextKey = () => [S.project?.path, SE.q, SE.case, SE.regex].join('|');
function seRow(x, i) {
  const on = i === SE.sel ? ' on' : '';
  if (x.type === 'sec') return `<div class="se-sec"><span>${esc(x.title)}</span>${x.more ? `<a data-tab="${x.tab}">mais ${x.more}</a>` : ''}</div>`;
  if (x.type === 'note') return `<div class="se-note">${x.spin ? '<span class="spin"></span> ' : ''}${esc(x.text)}</div>`;
  if (x.type === 'gotext') return `<div class="se-row${on}" data-i="${i}">${SEARCH_ICO}<span class="nm">Buscar <b>${esc(x.text)}</b> no texto dos arquivos</span><span class="kb" style="margin-left:auto">Ctrl+Shift+F</span></div>`;
  if (x.type === 'sym' && x.s.ext) { const s = x.s, k = SE_KIND[s.kind] || ['•', 'sym'];
    return `<div class="se-row${on}" data-i="${i}" title="${esc((() => { try { return decodeURIComponent(s.uri); } catch { return s.uri; } })())}"><span class="se-kind k-${k[1]}">${k[0]}</span><span class="nm">${seHl(s.name, x.m?.idx)}</span>${s.container ? `<span class="kb">${esc(s.container)}</span>` : ''}<span class="loc">${esc(s.lib)}</span></div>`; }
  if (x.type === 'sym') { const s = x.s, k = SE_KIND[s.kind] || ['•', 'sym'];
    return `<div class="se-row${on}" data-i="${i}" title="${esc(s.p)}:${s.line}"><span class="se-kind k-${k[1]}">${k[0]}</span><span class="nm">${esc(s.name)}</span>${s.container ? `<span class="kb">${esc(s.container)}</span>` : ''}<span class="loc">${esc(s.p)}:${s.line}</span></div>`; }
  if (x.type === 'action') return `<div class="se-row${on}" data-i="${i}">${x.a.icon || ''}<span class="nm">${seHl(x.a.label, x.m.idx)}</span>${x.a.k ? `<span class="kb">${esc(x.a.k)}</span>` : ''}</div>`;
  if (x.type === 'hit') { const h = x.h; const t = h.text; const a = h.off, b = h.off + h.len;
    return `<div class="se-row hit${on}" data-i="${i}"><span class="code">${h.cut ? '…' : ''}${esc(t.slice(0, a).trimStart())}<b class="hl">${esc(t.slice(a, b))}</b>${esc(t.slice(b))}</span><span class="loc" title="${esc(h.p)}">${esc(fileName(h.p))}:${h.line}</span></div>`; }
  const f = x.f; const dir = dirName(f.p);
  const icon = treeIcon({ name: fileName(f.p), java: f.java, test: f.test });
  const where = x.type === 'class' ? (f.pkg || dir) : dir;
  const line = x.line ? `<span class="kb">:${x.line}</span>` : '';
  return `<div class="se-row${on}${seThird(f.p) ? ' dim' : ''}" data-i="${i}" title="${esc(f.p)}">${icon}<span class="nm">${seHl(x.nm, x.m.idx)}</span>${line}<span class="loc">${esc(where)}</span></div>`;
}
function seRender(keepScroll) {
  const box = $('#se'); if (!box || box.hidden) return;
  $('#seTabs').innerHTML = SE_TABS.map(([k, l]) => `<button data-tab="${k}" class="${SE.tab === k ? 'on' : ''}">${l}</button>`).join('');
  $('#seOpts').innerHTML = SE.tab === 'text' ? `<button id="seCase" class="${SE.case ? 'on' : ''}" title="Diferenciar maiúsculas">Aa</button><button id="seRegex" class="${SE.regex ? 'on' : ''}" title="Expressão regular">.*</button>` + (SE.text && SE.textQ === seTextKey() && !SE.text.error ? `<span class="cnt2">${SE.text.hits.length}${SE.text.truncated ? '+' : ''} em ${SE.text.files} arquivo(s)${SE.text.running && SE.text.of ? ` · ${Math.round(100 * SE.text.seen / SE.text.of)}%` : ''}</span>` : '') : (S.project ? `<span class="cnt2">${esc(S.project.name)}</span>` : '');
  $('#seIn').placeholder = { all: 'Buscar em tudo (classes, arquivos, ações)', classes: 'Classe (CamelHumps: PaCo, pacote.Classe, Classe:linha)', files: 'Arquivo (nome, pasta/arquivo, arquivo:linha)', text: 'Texto em todos os arquivos', actions: 'Ação' }[SE.tab];
  const list = $('#seList'); const st = list.scrollTop;
  list.innerHTML = SE.items.map(seRow).join('');
  if (keepScroll) list.scrollTop = st;
  list.querySelector('.se-row.on')?.scrollIntoView({ block: 'nearest' });
  onClick($('#seTabs'), 'button', (b) => seTab(b.dataset.tab));
  onClick(list, '.se-sec a[data-tab]', (a) => seTab(a.dataset.tab));
  list.querySelectorAll('.se-row').forEach(r => { r.onmousemove = () => { const i = +r.dataset.i; if (SE.sel !== i) { SE.sel = i; list.querySelectorAll('.se-row.on').forEach(x => x.classList.remove('on')); r.classList.add('on'); } }; r.onclick = () => seGo(+r.dataset.i); });
  $('#seCase')?.addEventListener('click', () => { SE.case = !SE.case; store.set('seCase', SE.case); seTextSearch(); });
  $('#seRegex')?.addEventListener('click', () => { SE.regex = !SE.regex; store.set('seRegex', SE.regex); seTextSearch(); });
}
function seTextSearch() {
  clearTimeout(SE.textTimer);
  if (SE.textQ !== seTextKey() || SE.tab !== 'text') seStop();
  if (SE.tab !== 'text' || !SE.q.trim() || !S.project) { seBuild(); seRender(); return; }
  const key = seTextKey(); if (SE.textQ === key && SE.text && !SE.textOld) { seBuild(); seRender(); return; }
  SE.text = null; SE.textOld = false; SE.textQ = key; seBuild(); seRender();
  const seq = ++SE.seq;
  SE.textTimer = setTimeout(async () => {
    if (!S.remote) return seLive(key, seq);
    let r; try { r = await api('search', { project: S.project.path, q: SE.q, case: SE.case ? '1' : null, regex: SE.regex ? '1' : null }); } catch (e) { r = { error: e.message, hits: [] }; }
    if (seq !== SE.seq) return; SE.text = r; seBuild(); seRender();
  }, 250);
}
// os resultados aparecem enquanto a busca anda; fechar a conexão desiste dela
function seLive(key, seq) {
  const u = new URL('/api/search/ws', location.origin); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
  u.searchParams.set('project', S.project.path); u.searchParams.set('q', SE.q);
  if (SE.case) u.searchParams.set('case', '1'); if (SE.regex) u.searchParams.set('regex', '1');
  const ws = SE.live = new WebSocket(u), r = { hits: [], files: 0, running: true, seen: 0, of: 0 }; let drawn = 0, later = null;
  const draw = () => { later = null; drawn = Date.now(); if (SE.live !== ws) return; SE.text = r; seBuild(); seRender(true); };
  const soon = () => { if (!later) later = setTimeout(draw, Math.max(0, 80 - (Date.now() - drawn))); };
  const over = (error) => { if (!r.running) return; r.running = false; if (error) { r.error = error; r.hits = []; } soon(); };
  ws.onmessage = (e) => {
    if (seq !== SE.seq) return ws.close();
    const m = JSON.parse(e.data); if (m.error) return over(m.error);
    r.files = m.files; if (m.done) { r.truncated = m.truncated; return over(); }
    r.hits.push(...m.hits); r.seen = m.seen; r.of = m.of; soon();
  };
  ws.onclose = () => over(r.hits.length ? '' : 'A busca parou no meio. Tente de novo.');
}
function seStop() { const ws = SE.live; SE.live = null; if (ws) { ws.close(); if (SE.text?.running) SE.text = null; } }
function seTab(t) { SE.tab = t; SE.sel = 0; store.set('seTab', t); if (t === 'text') seTextSearch(); else { seBuild(); seRender(); } $('#seIn').focus(); }
async function seGo(i) {
  const x = SE.items[i];
  if (!seSelectable(x)) { if (S.project && SE.indexFor !== S.project.path) SE.pendingEnter = true; return; }
  SE.pendingEnter = false;
  if (x.type === 'gotext') return seTab('text');
  seClose();
  if (x.type === 'action') return x.a.run();
  if (x.type === 'hit') { await openFile(x.h.p, 'editor', x.h.line); seSelectRange(x.h.line, x.h.col, x.h.len); return; }
  if (x.type === 'sym' && x.s.ext) return BS.lsp.openSymbol(x.s);
  if (x.type === 'sym') { await openFile(x.s.p, 'editor', x.s.line); seSelectRange(x.s.line, x.s.col, x.s.name.length); return; }
  await openFile(x.f.p, 'editor', x.line || undefined);
  if (x.line && x.col) seSelectRange(x.line, x.col, 0);
}
// símbolos do projeto vindos dos servidores de linguagem (funções, structs, traits, métodos...), além do índice próprio
const SE_KIND = { 2: ['M', 'mod'], 3: ['N', 'mod'], 5: ['C', 'type'], 6: ['m', 'fn'], 7: ['p', 'var'], 8: ['f', 'var'], 9: ['c', 'fn'], 10: ['E', 'type'], 11: ['I', 'type'], 12: ['ƒ', 'fn'], 13: ['v', 'var'], 14: ['K', 'const'], 22: ['e', 'const'], 23: ['S', 'type'], 26: ['T', 'type'] };
const seSymsOf = (q) => SE.sym && SE.symQ === q && SE.symFor === (S.project && S.project.path) ? SE.sym : [];
const seSyms = (q) => seSymsOf(q).filter(s => !s.ext).map(s => ({ type: 'sym', s }));
// classes das dependências do projeto (JDK, jars, crates, node_modules...), como os servidores de linguagem dele as
// enxergam; o nome mais parecido com o digitado primeiro, e nome igual antes de tudo (System acha java.lang.System)
function seExt(raw) {
  const { q, pkg } = seParse(raw); if (!q) return [];
  return seSymsOf(raw).filter(s => s.ext && (!pkg || (s.container || '').toLowerCase().includes(pkg))).map((s, n) => {
    const m = seMatch(q, s.name);
    const score = (m ? m.score : -500) + (s.name === q ? 1000 : s.name.toLowerCase() === q.toLowerCase() ? 600 : 0) - n * 0.01 - (s.container || '').length * 0.1;
    return { type: 'sym', s, m, score };
  }).sort((a, b) => b.score - a.score).slice(0, 100);
}
let seSymT = null;
function seSymSearch() {
  clearTimeout(seSymT);
  const q = SE.q.trim(); if (!q || SE.tab === 'files' || SE.tab === 'actions' || !BS.lsp || !BS.lsp.workspaceSymbols) return;
  seSymT = setTimeout(async () => {
    const proj = S.project?.path, r = await BS.lsp.workspaceSymbols(q);
    if (!r || SE.q.trim() !== q) return;
    SE.sym = r; SE.symQ = SE.q; SE.symFor = proj;
    if (!$('#se').hidden) { seBuild(); seRender(true); }
  }, 120);
}
function seSelectRange(line, col, len) {
  if (!editor || !S.active || S.active.mode !== 'editor') return;
  setTimeout(() => { editor.setSelection(new monaco.Range(line, col, line, col + len)); editor.revealRangeInCenter(new monaco.Range(line, col, line, col + len)); editor.focus(); }, 150);
}
function seClose() { seStop(); const b = $('#se'); if (b) b.hidden = true; $('#seBack')?.setAttribute('hidden', ''); }
async function openSearch(tab) {
  let box = $('#se');
  if (!box) {
    document.body.insertAdjacentHTML('beforeend', `<div id="seBack" hidden></div><div id="se" hidden role="dialog" aria-label="Buscar em tudo">
      <div class="se-head"><div id="seTabs" class="se-tabs"></div><div id="seOpts" class="se-opts"></div></div>
      <div class="se-in">${SEARCH_ICO}<input id="seIn" spellcheck="false" autocomplete="off"></div>
      <div id="seList" class="se-list"></div></div>`);
    box = $('#se');
    $('#seBack').onclick = seClose;
    const inp = $('#seIn');
    inp.oninput = () => { SE.q = inp.value; SE.sel = 0; if (SE.tab === 'text') seTextSearch(); else { seBuild(); seRender(); seSymSearch(); } };
    inp.onkeydown = (e) => {
      const move = (d) => { const n = SE.items.length; let i = SE.sel; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (seSelectable(SE.items[i])) break; } SE.sel = i; seRender(true); };
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'PageDown') { e.preventDefault(); for (let k = 0; k < 10; k++) move(1); }
      else if (e.key === 'PageUp') { e.preventDefault(); for (let k = 0; k < 10; k++) move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); seGo(SE.sel); }
      else if (e.key === 'Tab') { e.preventDefault(); const i = SE_TABS.findIndex(([k]) => k === SE.tab); seTab(SE_TABS[(i + (e.shiftKey ? -1 : 1) + SE_TABS.length) % SE_TABS.length][0]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); seClose(); }
    };
  }
  const wasOpen = !box.hidden;
  SE.tab = tab || (wasOpen ? 'all' : store.get('seTab', 'all')); SE.sel = 0;
  box.hidden = false; $('#seBack').hidden = false;
  const inp = $('#seIn');
  // texto selecionado no editor vira a busca (como no IntelliJ)
  const selText = editor && S.active?.mode === 'editor' && document.activeElement?.closest('#mon') ? editor.getModel().getValueInRange(editor.getSelection()) : '';
  if (selText && !selText.includes('\n') && selText.length < 120) inp.value = selText;
  SE.q = inp.value; inp.focus(); inp.select();
  if (SE.tab === 'text') seTextSearch(); else { seBuild(); seRender(); }
  if (S.project && (!SE.index || SE.indexFor !== S.project.path)) { await seIndex(); if (!box.hidden) { seBuild(); seRender(); if (SE.pendingEnter) seGo(SE.sel); } }
}
// login ou diálogo (.dlg) aberto na frente da IDE
const modalOpen = () => !$('#login').hidden || !!document.querySelector('.dlg.scrim:not([hidden])');
// Shift duas vezes, sem outra tecla no meio (vale também com o foco dentro do editor)
(() => {
  let last = 0, clean = false;
  window.addEventListener('keydown', (e) => { if (e.key === 'Shift') { if (!e.repeat) clean = true; } else { clean = false; last = 0; } }, true);
  window.addEventListener('keyup', (e) => {
    if (e.key !== 'Shift' || !clean) return; clean = false;
    if (modalOpen()) return;
    const now = performance.now();
    if (now - last < 400) { last = 0; openSearch(); } else last = now;
  }, true);
  window.addEventListener('mousedown', () => { last = 0; clean = false; }, true);
})();
