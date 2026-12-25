'use strict';
// ===== O que aparece na margem do editor: linhas alteradas (estilo IntelliJ), lint ao vivo e a lista de problemas. =====
// maior sequência comum das linhas: dp[i * (B.length + 1) + j] = quantas A[i..] e B[j..] têm em comum
function lcsTable(A, B) {
  const n = A.length, m = B.length, W = m + 1, dp = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * W + j] = A[i] === B[j] ? dp[(i + 1) * W + j + 1] + 1 : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
  return dp;
}
function lineDiff(a, b) {
  const A = a.split('\n'), B = b.split('\n'); const n = A.length, m = B.length;
  if (n * m > 4e6) return null; // grande demais: pula
  const W = m + 1, dp = lcsTable(A, B);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (A[i] === B[j]) { i++; j++; } else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) { out.push({ t: 'del', at: j }); i++; } else { out.push({ t: 'add', line: j + 1 }); j++; } }
  while (i < n) { out.push({ t: 'del', at: j }); i++; } while (j < m) { out.push({ t: 'add', line: j + 1 }); j++; }
  return out;
}
function gutterMarks(tab) {
  if (!tab.base || tab.mode !== 'editor') return;
  const d = lineDiff(tab.base, tab.model.getValue()); if (!d) return;
  const dels = new Set(d.filter(x => x.t === 'del').map(x => x.at + 1));
  const decos = [];
  d.filter(x => x.t === 'add').forEach(x => decos.push({ range: new monaco.Range(x.line, 1, x.line, 1), options: { linesDecorationsClassName: dels.has(x.line) ? 'gut-mod' : 'gut-add', isWholeLine: true } }));
  dels.forEach(l => { if (!d.some(x => x.t === 'add' && x.line === l)) decos.push({ range: new monaco.Range(Math.min(l, tab.model.getLineCount()), 1, Math.min(l, tab.model.getLineCount()), 1), options: { linesDecorationsClassName: 'gut-del' } }); });
  // no modelo da aba (o editor pode estar mostrando outra aba quando a base do diff chega)
  if (!tab.model.isDisposed()) tab.decos = tab.model.deltaDecorations(tab.decos || [], decos);
}

async function tsDiagnostics(tab) {
  try {
    const ts = monaco.languages.typescript; if (!ts) return [];
    const getW = tab.lang === 'typescript' ? ts.getTypeScriptWorker : ts.getJavaScriptWorker;
    const w = await (await getW())(tab.model.uri); const u = tab.model.uri.toString();
    const diags = [...await w.getSyntacticDiagnostics(u), ...await w.getSemanticDiagnostics(u)];
    const flat = (m) => typeof m === 'string' ? m : (m.messageText + (m.next ? ' → ' + m.next.map(flat).join(' ') : ''));
    const SOFT = new Set([2307, 2304, 2305, 2339, 2503, 2580, 2582, 2583, 2584, 2591, 2792, 7016, 1259, 1192]);
    return diags.map(d => { const pos = tab.model.getPositionAt(d.start || 0); const soft = SOFT.has(d.code); return { line: pos.lineNumber, col: pos.column, sev: d.category === 1 && !soft ? 'error' : 'warning', msg: flat(d.messageText) + (soft ? ' (sem tipos do projeto)' : ''), rule: 'TS' + d.code }; });
  } catch { return []; }
}
async function lintAll() {
  if (!S.project || !S.changes.length) { toast('Nada para lintar'); return; }
  const files = S.changes.filter(c => c.code !== 'D').slice(0, 150);
  $('#stLint').hidden = false; $('#stLint').className = 's'; $('#stLint').textContent = `lint 0/${files.length}…`; $('#problems').hidden = false; $('#probSub').textContent = 'alterações do projeto';
  const all = []; let done = 0;
  const worker = async () => { while (files.length) { const c = files.shift(); try { const r = await api('lint', { project: S.project.path, file: c.path }); r.problems.forEach(p => all.push({ ...p, file: c.path })); } catch {} done++; $('#stLint').textContent = `lint ${done}…`; renderProblemList(all, true); } };
  await Promise.all([worker(), worker(), worker()]);
  renderProblemList(all, true);
  lintStatus(all.length, `${plural(all.length, 'problema')} em ${new Set(all.map(p => p.file)).size} arquivo(s)`);
  if (!all.length) toast('Lint ok nas alterações');
}
// as linguagens com conferência embutida no núcleo (app/lychee/lint/code.lych), em todos os arquivos
async function lintProject() {
  if (!S.project) { toast('Abra um projeto'); return; }
  $('#stLint').hidden = false; $('#stLint').className = 's'; $('#stLint').textContent = 'lint do projeto…';
  try {
    const r = await api('lint/project', { project: S.project.path });
    const said = `${plural(r.files, 'arquivo')}, ${r.lines.toLocaleString('pt-BR')} linhas em ${r.ms} ms`;
    $('#problems').hidden = false; $('#probSub').textContent = `projeto inteiro · ${said}`;
    renderProblemList(r.problems, true);
    lintStatus(r.problems.length, `${plural(r.problems.length, 'problema')} no projeto`);
    toast(`Lint: ${said}`, 'ok');
  } catch (e) { lintStatus(0); toast('Lint falhou: ' + e.message); }
}
// quiet: quem chamou (o salvar) mostra o resultado no próprio aviso; devolve a resposta do lint
// rodapé: só aparece quando há problema (clicar abre a lista); "markdown: ok" e parecidos não dizem nada a ninguém
function lintStatus(n, text) {
  const el = $('#stLint'); el.hidden = !n; el.className = 's' + (n ? ' warn' : '');
  el.textContent = n ? (text || plural(n, 'problema')) : '';
}
$('#stLint').onclick = () => { $('#problems').hidden = false; };
async function runLint(tab = S.active, quiet) {
  if (!tab) { lintAll(); return; }
  if (!quiet) ofProject = null; // pediu a conferência deste arquivo
  try {
    const r = await api('lint', { project: tab.project, file: tab.path });
    if (!S.tabs.includes(tab)) return; // a aba fechou (ou o arquivo foi movido) enquanto o lint rodava
    const show = () => {
      tab.problems = r.problems; tab.lintTool = r.tool || r.note;
      tab.toolProblems = r.problems.slice(0, r.extra || 0); // o que só a ferramenta sabe dizer: o lint ao vivo não apaga
      lintMarkers(tab);
    };
    if (r.client === 'ts' && (tab.lang === 'typescript' || tab.lang === 'javascript')) {
      show(); // o TypeScript do editor pode demorar, e o que o núcleo achou não espera por ele
      const d = await tsDiagnostics(tab); if (!S.tabs.includes(tab)) return;
      r.problems = r.problems.concat(d); if (d.length || !r.problems.length) r.tool = (r.tool || '') + (r.tool?.includes('typescript') ? '' : ' + typescript');
    }
    show();
    if (r.problems.length) { if (quiet !== 'auto') $('#problems').hidden = false; } else if (!quiet) toast(r.tool ? 'Lint ok' : r.note);
    return r;
  } catch (e) { toast('Lint falhou: ' + e.message); }
}
// lint ao vivo: as regras de texto do núcleo (HTML, JSP, XML, JSON, TOML, YAML, Dockerfile, Makefile, LaTeX, shaders,
// centenas de formatos: app/lychee/lint) sobre o texto do editor, ao abrir e enquanto digita, sem esperar o salvar.
// O núcleo responde live: false para o que precisa do arquivo em disco ou de ferramenta (JavaScript, Perl...): esses
// tipos ficam anotados e seguem só no salvar.
const NO_LIVE = new Set();
const liveKey = (p) => { const n = fileName(p).toLowerCase(); return n.includes('.') ? n.slice(n.lastIndexOf('.')) : n; };
function liveLintSoon(tab, ms = 600) {
  if (!tab || tab.mode !== 'editor' || !tab.model || NO_LIVE.has(liveKey(tab.path))) return;
  clearTimeout(tab.liveT); tab.liveT = setTimeout(() => liveLint(tab), ms);
}
async function liveLint(tab) {
  if (tab.model.isDisposed()) return;
  const body = tab.model.getValue(); if (body.length > 2e6) return;
  const u = new URL('/api/lint', location.origin); u.searchParams.set('project', tab.project); u.searchParams.set('file', tab.path);
  let r; try { r = await (await fetch(u, { method: 'POST', body })).json(); } catch { return; }
  if (r?.live === false) { NO_LIVE.add(liveKey(tab.path)); return; }
  // resposta velha (você continuou digitando) ou aba fechada: descarta
  if (!r || r.error || !r.problems || tab.model.isDisposed() || tab.model.getValue() !== body) return;
  tab.problems = r.problems.concat(tab.toolProblems || []); tab.lintTool = r.tool || r.note;
  if (tab !== S.active) return; // ao ativar a aba, lintMarkers aplica o que ficou guardado
  lintMarkers(tab);
}
function lintMarkers(tab) {
  const p = tab.problems || [];
  if (tab.model) monaco.editor.setModelMarkers(tab.model, 'bs-lint', p.map(x => ({ startLineNumber: x.line, startColumn: x.col, endLineNumber: x.end_line || x.line, endColumn: x.end_line ? x.end_col : x.col + 1, message: x.msg + (x.rule ? ` (${x.rule})` : ''), severity: x.sev === 'error' ? monaco.MarkerSeverity.Error : x.sev === 'info' ? monaco.MarkerSeverity.Info : monaco.MarkerSeverity.Warning })));
  const b = $('#badge-problems'); if (b) { b.hidden = !p.length; b.textContent = p.length; }
  if (tab === S.active) lintStatus(p.length);
  renderProblems(tab);
}
// o que o verificador sabe consertar aparece na lâmpada (Ctrl+.) em cima do problema
function registerLintFixes() {
  monaco.languages.registerCodeActionProvider('*', { provideCodeActions(model, range) {
    const actions = (model._tab?.problems || []).flatMap(p => (p.fixes || []).map(f => ({ f, at: new monaco.Range(f.line, f.col, f.end_line, f.end_col) })))
      // o texto pode ter mudado desde a conferência
      .filter(({ f, at }) => range.startLineNumber <= f.end_line && range.endLineNumber >= f.line && model.getValueInRange(at) === f.was)
      .map(({ f, at }) => ({ title: f.title, kind: 'quickfix', isPreferred: true, edit: { edits: [{ resource: model.uri, versionId: model.getVersionId(), textEdit: { range: at, text: f.text } }] } }));
    return { actions, dispose() {} };
  } }, { providedCodeActionKinds: ['quickfix'] });
}
let ofProject = null; // a lista do projeto que está à vista: { project, list }
function renderProblems(tab) {
  const p = tab.problems || [];
  if (ofProject && (ofProject.project !== tab.project || $('#problems').hidden)) ofProject = null;
  // com a lista do projeto aberta, a conferência de um arquivo troca só o que é dele
  if (ofProject) { renderProblemList(ofProject.list.filter(x => x.file !== tab.path).concat(p.map(x => ({ ...x, file: tab.path }))), true); return; }
  $('#probSub').textContent = tab.lintTool ? `${fileName(tab.path)} · ${tab.lintTool}` : '';
  renderProblemList(p.map(x => ({ ...x, file: tab.path })), false, tab);
}
function renderProblemList(p, multi, tab) {
  ofProject = multi ? { project: S.project.path, list: p } : null;
  const e = p.filter(x => x.sev === 'error').length, w = p.length - e;
  $('#probCnts').innerHTML = p.length ? `<span class="e">${plural(e, 'erro')}</span><span class="w">${plural(w, 'aviso')}</span>` : '';
  const sorted = p.slice().sort((a, b) => (a.file || '').localeCompare(b.file || '') || (a.sev === 'error' ? 0 : 1) - (b.sev === 'error' ? 0 : 1) || a.line - b.line);
  $('#probList').innerHTML = sorted.map((x, i) => `<div class="prob" data-i="${i}"><span class="sev ${x.sev}"></span>${multi ? `<span class="file" title="${esc(x.file)}">${esc(fileName(x.file))}</span>` : ''}<span class="loc">${x.line}:${x.col}</span><span>${esc(x.msg)}</span><span class="rule">${esc(x.rule)}</span></div>`).join('') || '<div class="empty">Nenhum problema.</div>';
  onClick($('#probList'), '.prob', async (el) => {
    const x = sorted[el.dataset.i];
    if (multi || !tab) { await openFile(x.file, 'editor'); tab = S.active; }
    revealAt(tab.mode === 'diff' ? diffEditor.getModifiedEditor() : editor, x.line, x.col);
  });
}
$('#btnProbClose').onclick = () => { $('#problems').hidden = true; if (S.active) renderProblems(S.active); };
