'use strict';
// ===== O Monaco: carregar, preferências do editor, modo leve e os dois editores (código e diff). =====
// cores dos tokens semânticos (vindos do servidor de linguagem, com prefixo "s-"; ver lsp.js). O que não tem regra aqui
// fica com a cor da sintaxe. c: { fn (declaração), call (chamada), type, field, konst, macro, lifetime, kw, ... }.
// Os mesmos nomes saem da coloração sem servidor (syntax.js). Modificador mais específico primeiro no nome da regra.
function semRules(c) {
  const r = (token, fg, style) => fg ? { token, foreground: String(fg).replace('#', ''), ...(style ? { fontStyle: style } : {}) } : null;
  return [
    r('s-function', c.call || c.fn), r('s-method', c.call || c.fn), r('s-function.declaration', c.fn), r('s-method.declaration', c.fn), r('s-function.definition', c.fn), r('s-method.definition', c.fn),
    r('s-property.static', c.field, 'italic'), r('s-property.declaration.static', c.field, 'italic'), r('s-class.declaration', c.type), r('s-namespace', c.ns), r('s-parameter', c.param), r('s-macro', c.macro), r('s-decorator', c.macro), r('s-attribute', c.macro),
    r('s-type', c.type), r('s-class', c.type), r('s-struct', c.type), r('s-enum', c.type), r('s-interface', c.type), r('s-typeAlias', c.type), r('s-builtinType', c.kw), r('s-typeParameter', c.type, 'italic'),
    r('s-property', c.field), r('s-enumMember', c.konst, 'italic'), r('s-variable.static', c.konst, 'italic'), r('s-variable.constant', c.konst, 'italic'), r('s-const', c.konst, 'italic'), r('s-static', c.konst, 'italic'),
    r('s-lifetime', c.lifetime, 'italic'), r('s-selfKeyword', c.kw), r('s-selfTypeKeyword', c.kw), r('s-keyword', c.kw),
    // o Monaco pinta token semântico sem regra com a cor da regra raiz (código comum), por cima da sintaxe: comentário,
    // texto, número e pontuação que o servidor manda (o rust-analyzer manda até os /// e //!) precisam de regra própria
    r('s-comment', c.comment, 'italic'), r('s-string', c.str), r('s-character', c.str), r('s-regexp', c.str),
    r('s-escapeSequence', c.num), r('s-formatSpecifier', c.num), r('s-invalidEscapeSequence', c.num), r('s-number', c.num), r('s-boolean', c.kw),
    ...['operator', 'punctuation', 'arithmetic', 'bitwise', 'comparison', 'logical', 'angle', 'brace', 'bracket', 'parenthesis', 'colon', 'comma', 'dot', 'semicolon', 'attributeBracket', 'macroBang'].map(t => r('s-' + t, c.delim)),
    r('s-builtinAttribute', c.macro), r('s-derive', c.macro), r('s-deriveHelper', c.macro), r('s-procMacro', c.macro), r('s-label', c.lifetime, 'italic'),
    // variável mutável sublinhada (como o rust-analyzer e o IntelliJ)
    { token: 's-variable.mutable', fontStyle: 'underline' }, { token: 's-parameter.mutable', fontStyle: 'underline' },
  ].filter(Boolean);
}
// Monaco vem junto do aplicativo (sem CDN): abre offline e mais rápido
const VS = location.origin + '/vendor/monaco/vs';
window.MonacoEnvironment = { getWorkerUrl: () => VS + '/base/worker/workerMain.js' };
require.config({ paths: { vs: VS } });
require(['vs/editor/editor.main'], () => {
  monaco = window.monaco;
  // temas de partida, até a Aparência (theme.js) aplicar o do usuário: as predefinições BlueScreen e BlueScreen Claro
  if (window.bsPresetMonaco) { monaco.editor.defineTheme('bs-dark', bsPresetMonaco('bluescreen')); monaco.editor.defineTheme('bs-light', bsPresetMonaco('bluescreen-claro')); } else {
  monaco.editor.defineTheme('bs-dark', { base: 'vs-dark', inherit: true, rules: [
    { token: '', foreground: 'BCBEC4' }, { token: 'comment', foreground: '7A7E85', fontStyle: 'italic' }, { token: 'keyword', foreground: 'CF8E6D' },
    { token: 'string', foreground: '6AAB73' }, { token: 'number', foreground: '2AACB8' }, { token: 'type', foreground: 'BCBEC4' }, { token: 'type.identifier', foreground: 'C77DBB' },
    { token: 'identifier', foreground: 'BCBEC4' }, { token: 'delimiter', foreground: 'BCBEC4' }, { token: 'tag', foreground: 'D5B778' }, { token: 'attribute.name', foreground: 'BCBEC4' }, { token: 'attribute.value', foreground: '6AAB73' },
    { token: 'annotation', foreground: 'B3AE60' }, { token: 'metatag', foreground: 'B3AE60' }, { token: 'variable', foreground: 'C77DBB' },
    ...semRules({ fn: '#56A8F5', type: '#C77DBB', field: '#C77DBB', konst: '#C77DBB', macro: '#B3AE60', lifetime: '#20999D', kw: '#CF8E6D', comment: '#7A7E85', str: '#6AAB73', num: '#2AACB8', delim: '#BCBEC4' }),
  ], colors: {
    'editor.background': '#191B21', 'editor.foreground': '#BCBEC4', 'editorLineNumber.foreground': '#4B5059', 'editorLineNumber.activeForeground': '#A1A3AB',
    'editor.lineHighlightBackground': '#20232B', 'editor.selectionBackground': '#24467F', 'editorCursor.foreground': '#CED0D6', 'editorGutter.background': '#191B21',
    'editorIndentGuide.background1': '#313438', 'editorIndentGuide.activeBackground1': '#4B5059', 'diffEditor.insertedTextBackground': '#294436', 'diffEditor.removedTextBackground': '#4a2b2b',
    'diffEditor.insertedLineBackground': '#2a3b2d80', 'diffEditor.removedLineBackground': '#3f2a2a80', 'editorWidget.background': '#23262F', 'editorWidget.border': '#343A47', 'editorSuggestWidget.background': '#23262F', 'editorHoverWidget.background': '#23262F', 'editorHoverWidget.border': '#343A47', 'scrollbarSlider.background': '#343A4799', 'scrollbarSlider.hoverBackground': '#4A5263aa',
    'minimap.background': '#191B21', 'editorOverviewRuler.background': '#191B21', 'editorOverviewRuler.border': '#191B21', 'diffEditor.border': '#2A2F3A',
  }});
  monaco.editor.defineTheme('bs-light', { base: 'vs', inherit: true, rules: [
    { token: 'comment', foreground: '8C8C8C', fontStyle: 'italic' }, { token: 'keyword', foreground: '0033B3' }, { token: 'string', foreground: '067D17' }, { token: 'number', foreground: '1750EB' },
    { token: 'type.identifier', foreground: '871094' }, { token: 'tag', foreground: '0033B3' }, { token: 'attribute.value', foreground: '067D17' },
    ...semRules({ fn: '#00627A', type: '#000000', field: '#871094', konst: '#871094', macro: '#9E880D', lifetime: '#20999D', kw: '#0033B3' }),
  ], colors: { 'editor.background': '#FFFFFF', 'editor.lineHighlightBackground': '#F5F8FE', 'editor.selectionBackground': '#A6D2FF', 'editorLineNumber.foreground': '#AEB3C2', 'editorGutter.background': '#FFFFFF', 'diffEditor.insertedTextBackground': '#BEE6BE80', 'diffEditor.removedTextBackground': '#FFD5CC80' } });
  }
  try { const ts = monaco.languages.typescript; const co = { allowJs: true, checkJs: false, allowNonTsExtensions: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.NodeJs, experimentalDecorators: true, noEmit: true, jsx: ts.JsxEmit.Preserve }; ts.typescriptDefaults.setCompilerOptions(co); ts.javascriptDefaults.setCompilerOptions(co); ts.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false }); } catch {}
  registerJsp();
  registerGherkin();
  window.registerSmartTokens?.(); // antes do servidor de linguagem, que tem prioridade quando liga
  applyTheme();
  // falha ao abrir (servidor fora, resposta estranha): a mensagem aparece em vez da tela em branco
  boot().catch((e) => { splash(); if (e.message !== 'login') toast('Não foi possível abrir o BlueScreen: ' + e.message, 'err'); console.error(e); });
});

const editorOpts = () => ({ fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace", fontSize: S.fontSize || 13, fontLigatures: true, lineHeight: Math.round((S.fontSize || 13) * 1.7), minimap: { enabled: false }, scrollBeyondLastLine: false, renderLineHighlight: 'all', padding: { top: 8 }, wordWrap: S.wrap ? 'on' : 'off', automaticLayout: true, scrollbar: { verticalScrollbarSize: 10 }, roundedSelection: false, showFoldingControls: 'mouseover', lineNumbersMinChars: 4, 'semanticHighlighting.enabled': true, ...prefOpts(), theme: themeName() });
// Preferências do editor (Configurações › Editor): só o que foge do padrão fica guardado, em store 'editorPrefs'
const EDITOR_PREFS = { minimap: false, lineNumbers: 'on', whitespace: 'trailing', sticky: true, guides: true, brackets: true, folding: true, inlay: true, cursor: 'line', smooth: true, tabSize: 4, insertSpaces: true, detectIndent: true, autoClose: true, formatOnPaste: false };
const editorPrefs = () => ({ ...EDITOR_PREFS, ...(store.get('editorPrefs', null) || {}) });
// ----- Modo leve: menos efeitos para PC fraco (desligado por padrão) -----
// html.lite: o CSS tira animações, transições e desfoques (de toda a IDE e dos plugins); aqui o editor perde o que
// gasta processador a cada tecla ou rolagem, e a rolagem suave vira salto em qualquer scrollIntoView/scrollTo.
const isLite = () => document.documentElement.classList.contains('lite');
const LITE_OPTS = { minimap: { enabled: false }, smoothScrolling: false, cursorBlinking: 'solid', cursorSmoothCaretAnimation: 'off', stickyScroll: { enabled: false },
  bracketPairColorization: { enabled: false }, guides: { bracketPairs: false, indentation: false, highlightActiveIndentation: false }, 'semanticHighlighting.enabled': false,
  occurrencesHighlight: 'off', selectionHighlight: false, renderLineHighlight: 'line', codeLens: false, colorDecorators: false, inlayHints: { enabled: 'off' },
  matchBrackets: 'near', hover: { delay: 700 }, lightbulb: { enabled: 'off' }, mouseWheelScrollSensitivity: 1, fastScrollSensitivity: 5, renderValidationDecorations: 'editable' };
(function liteScroll() {
  const plain = (o) => (o && typeof o === 'object' && o.behavior === 'smooth' && isLite() ? { ...o, behavior: 'auto' } : o);
  for (const k of ['scrollIntoView', 'scrollTo', 'scrollBy']) { const f = Element.prototype[k]; Element.prototype[k] = function (o, ...r) { return f.call(this, plain(o), ...r); }; }
  for (const k of ['scrollTo', 'scrollBy']) { const f = window[k].bind(window); window[k] = (o, ...r) => f(plain(o), ...r); }
})();
function setLite(on) {
  on = !!on; if (on === isLite()) return;
  document.documentElement.classList.toggle('lite', on); store.set('lite', on);
  applyEditorPrefs(); BS.hooks.run('lite:change', on);
  toast(on ? 'Modo leve ligado: menos efeitos, mais desempenho' : 'Modo leve desligado', 'ok');
}
function prefOpts(p = editorPrefs()) {
  const auto = p.autoClose ? 'languageDefined' : 'never';
  return { minimap: { enabled: !!p.minimap }, lineNumbers: p.lineNumbers, renderWhitespace: p.whitespace, stickyScroll: { enabled: !!p.sticky }, guides: { bracketPairs: !!p.brackets, indentation: !!p.guides }, bracketPairColorization: { enabled: !!p.brackets },
    folding: !!p.folding, inlayHints: { enabled: p.inlay ? 'on' : 'off', fontSize: Math.max(10, (S.fontSize || 13) - 2), padding: true }, cursorStyle: p.cursor, smoothScrolling: !!p.smooth, cursorBlinking: p.smooth ? 'smooth' : 'blink', cursorSmoothCaretAnimation: p.smooth ? 'on' : 'off',
    tabSize: +p.tabSize || 4, insertSpaces: !!p.insertSpaces, detectIndentation: !!p.detectIndent, autoClosingBrackets: auto, autoClosingQuotes: auto, formatOnPaste: !!p.formatOnPaste, ...(isLite() ? LITE_OPTS : {}) };
}
function applyEditorPrefs() {
  const o = prefOpts(); editor?.updateOptions(o); diffEditor?.updateOptions(o);
  // largura e tipo da indentação são do modelo (arquivo aberto): os que não seguem o próprio arquivo mudam junto
  if (monaco && !o.detectIndentation) for (const m of monaco.editor.getModels()) m.updateOptions({ tabSize: o.tabSize, insertSpaces: o.insertSpaces });
}
function setEditorPref(k, v) {
  if (!(k in EDITOR_PREFS)) return;
  const p = { ...(store.get('editorPrefs', null) || {}) }; if (v === EDITOR_PREFS[k]) delete p[k]; else p[k] = v;
  store.set('editorPrefs', p); applyEditorPrefs(); BS.hooks.run('editor:prefs', editorPrefs());
}
const themeName = () => window.BS_MONACO_THEME || (document.documentElement.dataset.theme === 'light' ? 'bs-light' : 'bs-dark');
// tema: Monaco + barra de título da janela nativa (cor do fundo azul)
function applyTheme() {
  if (monaco) monaco.editor.setTheme(themeName());
  const dark = themeName() === 'bs-dark';
  desktop({ type: 'theme', dark, caption: getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() });
}
// janela do aplicativo (WebView2): mensagens para a parte nativa; no navegador não faz nada
const desktop = (msg) => { try { if (window.BS_DESKTOP && window.ipc) window.ipc.postMessage(JSON.stringify(msg)); } catch {} };

const LANG = { js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', json: 'json', html: 'html', htm: 'html', jsp: 'jsp', jspf: 'jsp', tag: 'jsp', vue: 'html', xml: 'xml', xsd: 'xml', wsdl: 'xml', css: 'css', scss: 'scss', less: 'less', md: 'markdown', py: 'python', java: 'java', kt: 'kotlin', go: 'go', rs: 'rust', c: 'c', h: 'c', cpp: 'cpp', cs: 'csharp', php: 'php', rb: 'ruby', sh: 'shell', bat: 'bat', ps1: 'powershell', yml: 'yaml', yaml: 'yaml', sql: 'sql', properties: 'ini', ini: 'ini', toml: 'ini', dockerfile: 'dockerfile', gradle: 'groovy', groovy: 'groovy', feature: 'gherkin', gherkin: 'gherkin', txt: 'plaintext' };
const langOf = (f) => { const n = f.toLowerCase(); if (n.endsWith('dockerfile')) return 'dockerfile'; return LANG[n.split('.').pop()] || 'plaintext'; };

// ===== Editor / abas =====
function ensureEditors() {
  const mon = $('#mon');
  if (!editor) {
    const d = document.createElement('div'); d.id = 'ed'; mon.appendChild(d);
    editor = monaco.editor.create(d, editorOpts());
    editor.onDidChangeCursorPosition(e => $('#stPos').textContent = `${e.position.lineNumber}:${e.position.column}`);
    editor.onDidChangeModelContent(() => markDirty(editor.getModel()));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    editor.addCommand(monaco.KeyCode.F1, () => BS.settings && BS.settings.open('atalhos')); // F1 são os atalhos do BlueScreen, não a paleta do Monaco
    editor.addAction({ id: 'bs.diff', label: 'Ver diff', contextMenuGroupId: 'navigation', contextMenuOrder: 0, run: () => S.active && openFile(S.active.path, 'diff', undefined, undefined, S.active.project) });
    editor.addAction({ id: 'bs.lint', label: 'Lint', contextMenuGroupId: 'navigation', contextMenuOrder: 1, run: () => runLint() });
    editor.addAction({ id: 'bs.present', label: 'Apresentar', contextMenuGroupId: 'navigation', contextMenuOrder: 2, run: () => present(true) });
  }
  if (!diffEditor) {
    const d = document.createElement('div'); d.id = 'dd'; mon.appendChild(d);
    diffEditor = monaco.editor.createDiffEditor(d, { ...editorOpts(), renderSideBySide: !S.inline, originalEditable: false, renderIndicators: true, ignoreTrimWhitespace: false, diffWordWrap: S.wrap ? 'on' : 'off', renderOverviewRuler: false, renderGutterMenu: false, useInlineViewWhenSpaceIsLimited: false });
    diffEditor.getModifiedEditor().onDidChangeCursorPosition(e => $('#stPos').textContent = `${e.position.lineNumber}:${e.position.column}`);
    diffEditor.getModifiedEditor().onDidChangeModelContent(() => { const m = diffEditor.getModifiedEditor().getModel(); if (m && m._tab) m._tab.preview = false; markDirty(m); });
    diffEditor.getModifiedEditor().addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, save);
    // no diff editável o Monaco usaria Alt+↑/↓ para mover a linha: aqui eles andam entre as alterações, como no diff só leitura
    diffEditor.getModifiedEditor().addCommand(monaco.KeyMod.Alt | monaco.KeyCode.DownArrow, () => goDiff('next'));
    diffEditor.getModifiedEditor().addCommand(monaco.KeyMod.Alt | monaco.KeyCode.UpArrow, () => goDiff('previous'));
    diffEditor.getModifiedEditor().addCommand(monaco.KeyCode.F1, () => BS.settings && BS.settings.open('atalhos'));
    diffEditor.getModifiedEditor().addAction({ id: 'bs.edit', label: 'Abrir como editor', contextMenuGroupId: 'navigation', contextMenuOrder: 0, run: () => S.active && openFile(S.active.path, 'editor', undefined, undefined, S.active.project) });
    diffEditor.getModifiedEditor().addAction({ id: 'bs.inline', label: 'Lado a lado / em linha', contextMenuGroupId: 'navigation', contextMenuOrder: 1, run: () => $('#btnInline').click() });
    diffEditor.getModifiedEditor().addAction({ id: 'bs.present2', label: 'Apresentar', contextMenuGroupId: 'navigation', contextMenuOrder: 2, run: () => present(true) });
    diffEditor.onDidUpdateDiff(() => updateDiffInfo());
    $('#diffInfo').innerHTML = '<span id="diffStat"></span><button class="icon-btn" id="diffPrev" title="Alteração anterior (Alt+↑)"><svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button><button class="icon-btn" id="diffNext" title="Próxima alteração (Alt+↓)"><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><span id="diffFile"><button class="icon-btn" id="fileePrev" title="Arquivo anterior (Alt+←)"><svg class="i" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><span id="diffFileN"></span><button class="icon-btn" id="fileeNext" title="Próximo arquivo (Alt+→)"><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></span>';
    $('#diffPrev').onclick = () => goDiff('previous'); $('#diffNext').onclick = () => goDiff('next');
    $('#fileePrev').onclick = () => stepFile(-1); $('#fileeNext').onclick = () => stepFile(1);
    BS.hooks.run('editor:ready', editor, diffEditor); // plugins acrescentam comandos e ações aos dois editores
  }
}
function goDiff(dir) {
  if (!diffEditor || viewer !== 'diff') return;
  try { diffEditor.goToDiff(dir); diffEditor.getModifiedEditor().focus(); return; } catch {}
  const ch = diffEditor.getLineChanges() || []; if (!ch.length) return;
  const cur = diffEditor.getModifiedEditor().getPosition().lineNumber;
  const next = dir === 'next' ? (ch.find(c => c.modifiedStartLineNumber > cur) || ch[0]) : (ch.slice().reverse().find(c => c.modifiedStartLineNumber < cur) || ch[ch.length - 1]);
  const ln = next.modifiedStartLineNumber || 1; diffEditor.getModifiedEditor().revealLineInCenter(ln); diffEditor.getModifiedEditor().setPosition({ lineNumber: ln, column: 1 }); diffEditor.getModifiedEditor().focus();
}
function updateDiffInfo() {
  const el = $('#diffInfo'); if (!S.active || S.active.mode !== 'diff') { el.hidden = true; return; }
  el.hidden = false; const ch = diffEditor.getLineChanges() || [];
  let add = 0, del = 0; ch.forEach(c => { if (c.modifiedEndLineNumber) add += c.modifiedEndLineNumber - c.modifiedStartLineNumber + 1; if (c.originalEndLineNumber) del += c.originalEndLineNumber - c.originalStartLineNumber + 1; });
  $('#diffStat').innerHTML = `${statHtml({ add, del })} <span>${ch.length} ${ch.length === 1 ? 'alteração' : 'alterações'}</span>`;
  const list = tabInList() ? chgList() : []; const fi = list.findIndex(c => c.path === S.active.path);
  $('#diffFile').hidden = fi < 0; if (fi >= 0) $('#diffFileN').textContent = `arquivo ${fi + 1}/${list.length}`;
}
