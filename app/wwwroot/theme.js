/* BlueScreen: Aparência. Temas (cores da interface, do código e da sintaxe), fontes, tamanho da interface e forma.
   Vem com predefinições prontas; tudo pode ser editado ao vivo e salvo como predefinição própria (exportável em JSON).
   O tema atual e as predefinições do usuário ficam em ~/.bluescreen-lychee/settings.json (rota /api/settings) e numa cópia
   local para pintar a tela já na abertura, sem piscar. */
(function () {
'use strict';
// ---------- o que um tema define ----------
// ui: variáveis CSS da interface. syntax: cores do código. fonts: famílias e tamanhos. shape: cantos e espaçamento.
const GROUPS = [
  ['Fundo da janela', [['canvas', 'Fundo (atrás das ilhas)'], ['canvas-fg', 'Texto sobre o fundo']]],
  ['Superfícies', [['bg', 'Editor de código'], ['panel', 'Painéis'], ['panel-2', 'Painel secundário'], ['hover', 'Passar o mouse'], ['sel', 'Seleção'], ['line', 'Bordas'], ['line-2', 'Bordas fortes']]],
  ['Texto', [['fg', 'Texto principal'], ['fg-2', 'Texto secundário'], ['muted', 'Texto apagado']]],
  ['Destaque', [['accent', 'Destaque'], ['accent-2', 'Destaque claro'], ['on-accent', 'Texto sobre o destaque']]],
  ['Estados', [['add', 'Adicionado / sucesso'], ['mod', 'Modificado'], ['del', 'Removido / erro'], ['warn', 'Aviso'], ['unk', 'Desconhecido']]],
  ['Ícones', [['ico', 'Pasta e arquivo'], ['ico-src', 'Código-fonte'], ['ico-test', 'Testes'], ['ico-res', 'Resources'], ['ico-web', 'Web'], ['j-class', 'Classe'], ['j-int', 'Interface'], ['j-enum', 'Enum'], ['j-exc', 'Exceção']]],
];
const SYNTAX = [['plain', 'Código comum'], ['comment', 'Comentários'], ['doc', 'Documentação (/** */, docstring)'], ['keyword', 'Palavras-chave'], ['string', 'Textos'], ['escape', 'Escapes e formatação (\\n, %s)'], ['number', 'Números'],
  ['constant', 'Constantes e enums'], ['type', 'Tipos e classes'], ['fn', 'Declaração de função'], ['call', 'Chamada de função'], ['field', 'Campos e propriedades'], ['function', 'Variáveis'], ['param', 'Parâmetros'],
  ['annotation', 'Anotações e macros'], ['tag', 'Tags (HTML/XML)'], ['attr', 'Atributos'], ['key', 'Chaves (JSON/YAML/TOML)'], ['regexp', 'Expressões regulares'], ['operator', 'Operadores'], ['delimiter', 'Pontuação']];
const UI_FONTS = ['IBM Plex Sans', 'Segoe UI Variable Text', 'Segoe UI', 'Inter', 'Bahnschrift', 'Calibri', 'Verdana', 'Tahoma', 'Arial', 'system-ui'];
const CODE_FONTS = ['JetBrains Mono', 'Cascadia Code', 'Cascadia Mono', 'Fira Code', 'Source Code Pro', 'Consolas', 'Lucida Console', 'Courier New'];

// ---------- predefinições ----------
const base = { fonts: { ui: 'IBM Plex Sans', uiZoom: 100, code: 'JetBrains Mono', codeSize: 13, lineHeight: 1.7, ligatures: true }, shape: { radius: 10, gap: 6 } };
// as cores: uma linha por cor, uma coluna por predefinição, na ordem de PRESETS; "-" quando ela fica com a cor padrão
const colorTable = (text) => PRESET_NAMES.map((_, col) => Object.fromEntries(text.trim().split('\n').map(l => l.split(/ +/)).filter(l => l[col + 1] !== '-').map(l => [l[0], '#' + l[col + 1]])));
const PRESET_NAMES = [
  ['bluescreen', 'BlueScreen', 'dark'],
  ['bluescreen-claro', 'BlueScreen Claro', 'light'],
  ['meia-noite', 'Meia-noite', 'dark'],
  ['floresta', 'Floresta', 'dark'],
  ['aurora', 'Aurora', 'dark'],
  ['grafite', 'Grafite', 'dark', { fonts: { ui: 'Segoe UI Variable Text', code: 'Cascadia Code' }, shape: { radius: 6, gap: 4 } }],
  ['cafe', 'Café', 'dark', { shape: { radius: 12 } }],
  ['papel', 'Papel', 'light', { fonts: { lineHeight: 1.8 }, shape: { radius: 8 } }],
  ['solar', 'Solar Claro', 'light'],
  ['contraste', 'Alto contraste', 'dark', { shape: { radius: 4, gap: 4 } }],
];
const ICON_COLORS = { ico: '#9CA3B0', 'ico-src': '#6CA2FF', 'ico-test': '#6CC271', 'ico-res': '#D9B25E', 'ico-web': '#47B2D4', 'j-class': '#6CA2FF', 'j-int': '#6CC271', 'j-enum': '#B794F6', 'j-exc': '#F0606E', unk: '#9AA7B0' };
const UI_COLORS = colorTable(`
ico        -      6C7380 -      -      -      9A9A9A -      7A6F5E 839496 E0E0E0
ico-src    -      2E63D4 A99DFF 7CC67C 5EE6DA FF9447 E9A27A 2F5D8A 268BD2 4DC3FF
ico-test   -      208A3C 4FD1A5 9FD49F -      -      -      3D7A3A 859900 -
ico-res    -      A87100 -      -      -      -      E8B04B A86A10 B58900 -
ico-web    -      1D8AAE -      -      -      -      -      2E7C8C 2AA198 -
j-class    -      2E63D4 A99DFF E0A44A 5EE6DA FF9447 E9A27A 2F5D8A 268BD2 4DC3FF
j-int      -      208A3C 4FD1A5 7CC67C 7EE08A 8BC34A 9DBF6E 3D7A3A 859900 3DFF7A
j-enum     -      7E4FD3 FF9BD2 -      FF8FCB C79BFF -      7B4F9E 6C71C4 E59BFF
j-exc      -      CF3B4A -      -      -      -      -      B23A3A DC322F FF4D4D
unk        -      6E7681 -      -      -      -      -      7A6F5E 93A1A1 -
canvas     0F1A2E D9E3F5 100D22 0D1913 061A1F 121212 1A120E E7DFD0 E4DCC4 000000
canvas-fg  9FB0CE 3D4F72 A9A2D6 9DB8A6 8FBFC4 A3A3A3 BFA693 5A5040 586E75 E0E0E0
bg         191B21 FFFFFF 16132B 111D17 0A1F24 171717 1F1713 FFFCF5 FDF6E3 000000
panel      1E2129 F8F9FB 1B1834 16231C 0E252B 1C1C1C 251C17 FBF7EF FBF3DD 0A0A0A
panel-2    23262F EFF2F7 221E3F 1B2B22 122E35 222222 2C221C F3EDE1 F2EAD3 121212
hover      2A2E39 E7EBF2 2A2550 22352A 183A42 2A2A2A 352921 EDE5D5 EEE6CE 1F1F1F
sel        23365C D3E1FF 3A2F7A 2C4A36 1C4D57 3A2A1C 4A3426 DCE6F0 E6DCC0 3D3300
line       2A2F3A E2E6ED 2A2548 223429 173A41 2A2A2A 3A2C24 E6DDCB E6DFCB 5C5C5C
line-2     343A47 D3D9E3 372F5E 2D4334 21484F 363636 47372D D8CCB6 D9D0B5 8A8A8A
fg         E1E4EA 1C1F26 ECE9FB E3EDE5 DDF4F4 EDEDED F2E7DD 2B2620 073642 FFFFFF
fg-2       B4B9C4 3E4450 BDB7DD B5C6B9 A6CDD0 BDBDBD CFBDAD 4E463B 2E4D57 F0F0F0
muted      737B8C 7D8594 7E77A6 6F8677 5F8A90 7A7A7A 8E7867 8C8170 839496 BDBDBD
accent     4C8DFF 2E63D4 8B7CFF E0A44A 2ED3C6 FF7A1A D9885B 2F5D8A 268BD2 FFD400
accent-2   6CA2FF 2457C4 A99DFF F0BA66 5EE6DA FF9447 E9A27A 24507A 1F78B8 FFE45C
on-accent  FFFFFF FFFFFF FFFFFF 1A1205 04201D 1A0D00 1F0F06 FFFFFF FFFFFF 000000
add        5FB865 2E8540 4FD1A5 7CC67C 7EE08A 8BC34A 9DBF6E 3D7A3A 859900 3DFF7A
mod        4C8DFF 2E63D4 8B7CFF 6FB3D2 2ED3C6 5AA9E6 7FA9C9 2F5D8A 268BD2 4DC3FF
del        F0606E CF3B4A FF6B8B E86B5F FF6FA3 F2545B E06C5F B23A3A DC322F FF4D4D
warn       E3A63A B87A10 F5B85C E0A44A FFC857 FFB020 E8B04B A86A10 B58900 FFB000`);
const SYNTAX_COLORS = colorTable(`
comment    6E7581 8C8C8C 6B6591 5E7366 4F767C 6A6A6A 7E6A5C 9A8F7C 93A1A1 9AE6B4
keyword    CF8E6D 0033B3 C792EA E0A44A FF8FCB FF9447 D9885B 2F5D8A 859900 4DC3FF
string     6AAB73 067D17 C3E88D A3C98A 9BE7A8 B5CEA8 B5C98A 4D7A2E 2AA198 FFD866
number     2AACB8 1750EB F78C6C D98E73 FFC857 79C0FF E8B04B 9A4A1F D33682 E59BFF
type       C77DBB 871094 FFCB6B 8DC5B8 5EE6DA E6E6E6 C9A0DC 7B4F9E B58900 3DFF7A
function   BCBEC4 1C1F26 82AAFF D7E3D9 BFE9EC D4D4D4 E8D9CB 2B2620 268BD2 FFFFFF
annotation B3AE60 9E880D FF9BD2 C9B458 FFB86B FFB020 D4B26A 8A6A10 CB4B16 FFB000
tag        D5B778 0033B3 FF7AA8 E0A44A FF8FCB FF9447 D9885B 2F5D8A 268BD2 4DC3FF
attr       BCBEC4 174AD4 C792EA 8DC5B8 5EE6DA 9CDCFE C9A0DC 9A4A1F 93A1A1 FFD866
delimiter  A1A6B0 555A66 89DDFF 93A79A 7FAAB0 9A9A9A A99484 6B6152 657B83 FFFFFF
plain      BCBEC4 1C1F26 D6D2F0 D2DED5 D2EEEF D4D4D4 E3D4C6 2B2620 586E75 FFFFFF`);
const PRESETS = PRESET_NAMES.map(([id, name, mode, extra], i) => ({ id, name, mode, builtin: true, ui: { ...ICON_COLORS, ...UI_COLORS[i] }, syntax: SYNTAX_COLORS[i], fonts: { ...base.fonts, ...extra?.fonts }, shape: { ...base.shape, ...extra?.shape } }));
// paleta completa de cada predefinição: além das 11 cores de base, declaração x chamada de função, campos, constantes,
// parâmetros, documentação, escapes, chaves de dados, regex e operadores. Harmonizadas por matiz: palavra-chave quente,
// texto verde, número frio, tipo dourado, função azul, membro orquídea; os parênteses por nível saem destas cores
const RICH_SYNTAX = colorTable(`
plain      C4C9D4 1F2430 D6D2F0 -      -      -      -      -      -      -
comment    687083 8B92A0 -      -      -      -      -      -      -      -
doc        7D8BA6 6A7C96 8A84B8 7A9283 6A9AA0 8A8A8A 9A8574 7E8A6E 8FA1A3 B4F0CC
keyword    EE9B72 B4461E -      -      -      -      -      -      -      -
string     8FCB8F 2E7D32 -      -      -      -      -      -      -      -
escape     F2A7C3 B3306D 89DDFF E6C46A FFC857 D7BA7D E8B04B B0471E DC322F FF9E64
number     5CC8D8 0A7FA3 -      -      -      -      -      -      -      -
constant   C79BF0 7A3EC2 FFB38A E8B489 FFA98A C8A2FF EFC27E B0471E DC322F E59BFF
type       E9C37E 946200 -      -      -      4EC9B0 -      -      -      -
fn         5FB2FF 1B5FD6 82AAFF 7FC4E0 7CC4FF DCDCAA 8FB8DE 0F7A6E 268BD2 FF9E64
call       A8CBF2 3767A6 A9C1FF B4D6E3 B2DCFF E6E1B8 BDD2E6 3B6F68 4A8FC2 FFC9A0
field      DA9DDB 8B2FA0 FF9CAC D9A6C9 C9A7FF 9CDCFE E6A3A3 8E3B6B 6C71C4 FF8AD8
function   C4C9D4 1F2430 D6D2F0 D2DED5 D2EEEF D4D4D4 E3D4C6 2B2620 586E75 FFFFFF
param      DCC6A8 7A5A35 E8C9A0 E3CFA6 F0D6A8 C6C6C6 E9C9A8 6E5530 8A7A4A FFFFFF
annotation C3D27A 6F7D0A -      -      -      -      -      -      -      -
tag        E9C37E 946200 -      -      -      -      -      -      -      -
attr       DA9DDB 8B2FA0 -      -      -      -      -      -      -      -
key        DA9DDB 8B2FA0 C792EA 8DC5B8 5EE6DA 9CDCFE C9A0DC 8E3B6B 6C71C4 FF8AD8
regexp     6FD6C2 0E7C6B 89DDFF 9FD4B8 FFB86B D16969 9FC7B4 2E7C8C CB4B16 FF9E64
operator   B5BCC8 3C4350 89DDFF B7C7BB 9FD0D4 C8C8C8 C4B2A2 4E463B 657B83 FFFFFF
delimiter  8C93A1 5D6472 -      -      -      -      -      -      -      -`);
// as cores de antes da paleta completa: um tema salvo que ainda as usa (sem a cor "fn") passa para as novas; o que o usuário mudou fica
const OLD_SYNTAX = Object.fromEntries(PRESETS.map(p => [p.id, { ...p.syntax }]));
PRESETS.forEach((p, i) => Object.assign(p.syntax, RICH_SYNTAX[i]));
// cores novas que um tema antigo (ou importado) não tem: derivadas das que ele tem
const fillSyntax = (s) => ({ ...s, doc: s.doc || s.comment, escape: s.escape || s.number, constant: s.constant || s.number, fn: s.fn || s.function, call: s.call || s.plain,
  field: s.field || s.attr || s.type, param: s.param || s.plain, key: s.key || s.attr, regexp: s.regexp || s.string, operator: s.operator || s.delimiter });

// ---------- estado ----------
const clone = (o) => JSON.parse(JSON.stringify(o));
const A = { settings: { theme: null, presets: [], dark: 'bluescreen', light: 'bluescreen-claro' }, theme: null, open: false, tab: 'cores', dirty: false };
const allPresets = () => [...PRESETS, ...(A.settings.presets || [])];
const normalize = (t) => {
  const b = PRESETS.find(p => p.id === (t && t.from)) || PRESETS.find(p => p.mode === (t && t.mode)) || PRESETS[0];
  if (t?.syntax && !t.syntax.fn) { const o = OLD_SYNTAX[b.id], sx = { ...t.syntax }; for (const k in sx) if (o[k] && String(sx[k]).toUpperCase() === o[k].toUpperCase()) delete sx[k]; t = { ...t, syntax: sx }; }
  return { ...clone(b), ...clone(t || {}), ui: { ...b.ui, ...((t?.ui) || {}) }, syntax: { ...b.syntax, ...((t?.syntax) || {}) }, fonts: { ...b.fonts, ...((t?.fonts) || {}) }, shape: { ...b.shape, ...((t?.shape) || {}) }, builtin: false };
};

// ---------- aplicar ----------
const rgbOf = (hex) => { let h = (hex || '#000000').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
// CSS aceita rgba(); o Monaco só aceita hex (#RRGGBBAA) e pinta de vermelho o que não entende
const hexA = (hex, a) => `rgba(${rgbOf(hex).join(',')},${a})`;
const hexM = (hex, a) => '#' + [...rgbOf(hex), Math.round(Math.max(0, Math.min(1, a)) * 255)].map(v => v.toString(16).padStart(2, '0')).join('');
const q = (f) => /[\s,]/.test(f) && !/^["']/.test(f) && f !== 'system-ui' ? `'${f}'` : f;
function cssVars(t) {
  const v = { ...t.ui };
  v['canvas-hover'] = hexA(t.ui['canvas-fg'], t.mode === 'light' ? .12 : .09);
  v['canvas-on'] = hexA(t.ui['accent-2'], .18);
  v['tree-sel'] = t.ui.sel; v['tree-sel-blur'] = t.ui.hover; v['tab-active-bg'] = t.ui.bg;
  v.shadow = t.mode === 'light' ? `0 12px 32px ${hexA(t.ui.fg, .16)}, 0 0 0 1px ${hexA(t.ui.fg, .05)}` : '0 12px 32px rgba(0,0,0,.5), 0 0 0 1px rgba(255,255,255,.04)';
  v.ui = `${q(t.fonts.ui)}, 'Segoe UI', system-ui, sans-serif`;
  v.mono = `${q(t.fonts.code)}, 'Cascadia Code', Consolas, monospace`;
  // cores do código para a interface (valores no depurador, condições...)
  const sx = fillSyntax(t.syntax); for (const k of ['string', 'number', 'keyword', 'fn', 'field', 'type', 'comment', 'constant']) v['sx-' + k] = sx[k];
  v.r = t.shape.radius + 'px'; v['r-sm'] = Math.max(2, Math.round(t.shape.radius * .6)) + 'px'; v.gap = t.shape.gap + 'px';
  return v;
}
function monacoTheme(t) {
  const s = fillSyntax(t.syntax), u = t.ui, x = (c) => (c || '').replace('#', '');
  const it = (tok, c, style) => ({ token: tok, foreground: x(c), ...(style ? { fontStyle: style } : {}) });
  return {
    base: t.mode === 'light' ? 'vs' : 'vs-dark', inherit: true, semanticHighlighting: true,
    // nomes dos tokens das gramáticas do Monaco (o sufixo da linguagem, ".java", casa sozinho pelo prefixo)
    rules: [it('', s.plain), it('identifier', s.function), it('variable', s.function), it('variable.predefined', s.keyword), it('variable.language', s.keyword), it('variable.parameter', s.param),
      it('comment', s.comment, 'italic'), it('comment.doc', s.doc, 'italic'), it('comment.block.documentation', s.doc, 'italic'), it('comment.doc.param', s.annotation, 'italic'),
      it('keyword', s.keyword), it('keyword.operator', s.operator),
      it('string', s.string), it('string.escape', s.escape), it('string.escape.invalid', u.del), it('string.invalid', u.del), it('string.key.json', s.key), it('string.value.json', s.string), it('string.link', s.fn, 'underline'),
      it('number', s.number), it('constant', s.constant, 'italic'), it('constant.language', s.keyword), it('regexp', s.regexp), it('regexp.escape', s.escape), it('regexp.invalid', u.del),
      it('type', s.type), it('type.identifier', s.type), it('typeof', s.keyword), it('namespace', s.plain), it('key', s.key), it('keys', s.key), it('type.yaml', s.key), it('label', s.constant, 'italic'),
      it('function', s.fn), it('function.call', s.call), it('predefined', s.call), it('macro', s.annotation),
      it('delimiter', s.delimiter), it('operator', s.operator), it('operators', s.operator),
      it('tag', s.tag), it('tag.python', s.annotation), it('tag.yaml', s.annotation), it('tag.id', s.fn), it('tag.class', s.attr), it('metatag', s.annotation), it('metatag.content', s.string), it('annotation', s.annotation),
      it('attribute.name', s.attr), it('attribute.value', s.string), it('attribute.value.number', s.number), it('attribute.value.unit', s.number), it('attribute.value.hex', s.number), it('attribute.delimiter', s.delimiter),
      // Markdown: títulos fortes na cor de declaração, código em linha como texto, ênfases com estilo
      it('keyword.md', s.fn, 'bold'), it('variable.md', s.string), it('variable.source.md', s.plain), it('strong', s.plain, 'bold'), it('emphasis', s.plain, 'italic'), it('string.target.md', s.call, 'underline'),
      it('invalid', u.del),
      ...semRules({ fn: s.fn, call: s.call, type: s.type, field: s.field, konst: s.constant, macro: s.annotation, lifetime: s.constant, kw: s.keyword, comment: s.comment, str: s.string, num: s.number, delim: s.delimiter, param: s.param })],
    colors: {
      'editor.background': u.bg, 'editor.foreground': s.plain, 'editorGutter.background': u.bg, 'minimap.background': u.bg,
      'editorLineNumber.foreground': hexM(u.muted, .7), 'editorLineNumber.activeForeground': u['fg-2'], 'editorCursor.foreground': u.fg,
      'editor.lineHighlightBackground': hexM(u.fg, t.mode === 'light' ? .04 : .035), 'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': hexM(u['accent-2'], t.mode === 'light' ? .25 : .32), 'editor.inactiveSelectionBackground': hexM(u['accent-2'], .16),
      'editor.wordHighlightBackground': hexM(u['accent-2'], .14), 'editor.findMatchBackground': hexM(u.warn, .45), 'editor.findMatchHighlightBackground': hexM(u.warn, .22),
      'editorIndentGuide.background1': hexM(u.muted, .18), 'editorIndentGuide.activeBackground1': hexM(u.muted, .45), 'editorBracketMatch.background': hexM(u.accent, .18), 'editorBracketMatch.border': hexM(u.accent, .5),
      'editorWidget.background': u['panel-2'], 'editorWidget.border': u['line-2'], 'editorSuggestWidget.background': u['panel-2'], 'editorSuggestWidget.selectedBackground': u.sel, 'editorHoverWidget.background': u['panel-2'], 'editorHoverWidget.border': u['line-2'],
      'scrollbarSlider.background': hexM(u.muted, .28), 'scrollbarSlider.hoverBackground': hexM(u.muted, .45), 'editorOverviewRuler.border': u.bg, 'editorOverviewRuler.background': u.bg,
      'diffEditor.insertedTextBackground': hexM(u.add, .22), 'diffEditor.removedTextBackground': hexM(u.del, .22), 'diffEditor.insertedLineBackground': hexM(u.add, .1), 'diffEditor.removedLineBackground': hexM(u.del, .1), 'diffEditor.border': u.line,
      'editorBracketHighlight.foreground1': hexM(s.tag, .9), 'editorBracketHighlight.foreground2': hexM(s.field, .9), 'editorBracketHighlight.foreground3': hexM(s.fn, .9),
      'editorBracketHighlight.foreground4': hexM(s.tag, .9), 'editorBracketHighlight.foreground5': hexM(s.field, .9), 'editorBracketHighlight.foreground6': hexM(s.fn, .9), 'editorBracketHighlight.unexpectedBracket.foreground': u.del,
      'editorBracketPairGuide.activeBackground1': hexM(s.tag, .4), 'editorBracketPairGuide.activeBackground2': hexM(s.field, .4), 'editorBracketPairGuide.activeBackground3': hexM(s.fn, .4),
      'editorInlayHint.foreground': hexM(s.comment, .95), 'editorInlayHint.background': hexM(u.fg, .05), 'editorLink.activeForeground': s.fn,
      'stickyScroll.background': u.bg, 'editorStickyScrollHover.background': u.hover,
    },
  };
}
function apply(t, persistLocal = true) {
  A.theme = t;
  const root = document.documentElement;
  root.dataset.theme = t.mode === 'light' ? 'light' : 'dark';
  const v = cssVars(t);
  for (const [k, val] of Object.entries(v)) root.style.setProperty('--' + k, val);
  if (window.monaco) {
    monaco.editor.defineTheme('bs-custom', monacoTheme(t)); window.BS_MONACO_THEME = 'bs-custom'; monaco.editor.setTheme('bs-custom');
    const o = { fontFamily: v.mono, fontSize: t.fonts.codeSize, lineHeight: Math.round(t.fonts.codeSize * t.fonts.lineHeight), fontLigatures: !!t.fonts.ligatures };
    if (!document.getElementById('app').classList.contains('present')) { BS.editor?.updateOptions(o); BS.diffEditor?.updateOptions(o); }
    monaco.editor.remeasureFonts?.();
  }
  if (S.fontSize !== t.fonts.codeSize) { S.fontSize = t.fonts.codeSize; BS.hooks.run('codefont', S.fontSize); } // o terminal acompanha
  try { if (window.BS_DESKTOP && window.ipc) { window.ipc.postMessage(JSON.stringify({ type: 'theme', dark: t.mode !== 'light', caption: t.ui.canvas })); window.ipc.postMessage(JSON.stringify({ type: 'zoom', factor: (t.fonts.uiZoom || 100) / 100 })); } } catch {}
  if (persistLocal) try { localStorage.setItem('bs.themeCache', JSON.stringify(v)); localStorage.setItem('bs.theme', JSON.stringify(root.dataset.theme)); } catch {}
}
let saveTimer = 0;
function persist() {
  A.settings.theme = A.theme;
  if (A.theme.mode === 'light') A.settings.light = A.theme.from || A.settings.light; else A.settings.dark = A.theme.from || A.settings.dark;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => apiPost('settings', A.settings).catch(() => {}), 400);
}
function usePreset(id) {
  const p = allPresets().find(x => x.id === id); if (!p) return;
  const t = normalize(p); t.from = p.id; t.name = p.name;
  apply(t); persist(); if (A.open) renderPanel();
}

// ---------- integração com o núcleo ----------
// o núcleo chama applyTheme() ao criar o editor; aqui o tema vem da Aparência
// tema de uma predefinição para o Monaco (os temas de partida bs-dark/bs-light do núcleo, antes da Aparência carregar)
window.bsPresetMonaco = (id) => monacoTheme(normalize(PRESETS.find(p => p.id === id) || PRESETS[0]));
window.applyTheme = () => { if (A.theme) apply(A.theme, false); else monaco.editor.setTheme(themeName()); };
// zoom da fonte do código (Ctrl+roda, Ctrl+0...): vira o tamanho do código no tema atual
window.codeFont = function (size, quiet) {
  if (!A.theme) return;
  const n = Math.max(9, Math.min(36, Math.round(size)));
  A.theme.fonts.codeSize = n; apply(A.theme); persist();
  if (!quiet) toast(`Fonte do código: ${n}px`, null, 'font');
  if (A.open && A.tab === 'fontes') renderPanel();
};
// alterna entre o tema escuro e o claro escolhidos por último (ação "Tema claro / escuro" e a lua da tela de boas-vindas)
const toggleMode = () => usePreset(A.theme?.mode === 'light' ? (A.settings.dark || 'bluescreen') : (A.settings.light || 'bluescreen-claro'));

// ---------- painel Aparência ----------
const swatch = (t) => { const u = { ...PRESETS[0].ui, ...(t.ui || {}) }; return `<span class="sw4"><i style="background:${u.canvas}"></i><i style="background:${u.panel}"></i><i style="background:${u.accent}"></i><i style="background:${(t.syntax || {}).keyword || u.accent}"></i><i style="background:${(t.syntax || {}).string || u.add}"></i></span>`; };
function renderPanel() {
  const box = document.getElementById('apr'); if (!box) return;
  const t = A.theme; const cur = t.from;
  const presets = allPresets();
  const color = (path, key, label) => { const val = (path === 'ui' ? t.ui : t.syntax)[key] || '#000000'; return `<label class="crow"><span>${esc(label)}</span><input type="color" data-p="${path}" data-k="${esc(key)}" value="${esc(val.slice(0, 7))}"><input class="hex" data-p="${path}" data-k="${esc(key)}" value="${esc(val)}" spellcheck="false" maxlength="9"></label>`; };
  let body = '';
  if (A.tab === 'cores') body = GROUPS.map(([g, list]) => `<div class="cgrp"><h4>${esc(g)}</h4>${list.map(([k, l]) => color('ui', k, l)).join('')}</div>`).join('');
  else if (A.tab === 'sintaxe') body = `<div class="cgrp"><h4>Cores do código</h4>${SYNTAX.map(([k, l]) => color('syntax', k, l)).join('')}</div><div class="apr-prev" id="aprPrev"></div>`;
  else if (A.tab === 'fontes') body = `<div class="fgrid">
      <label>Fonte da interface<input list="aprUiFonts" data-f="ui" value="${esc(t.fonts.ui)}" spellcheck="false"></label>
      <label>Tamanho da interface<span class="rng"><input type="range" min="80" max="150" step="5" data-f="uiZoom" value="${t.fonts.uiZoom || 100}"><b>${t.fonts.uiZoom || 100}%</b></span></label>
      <label>Fonte do código<input list="aprCodeFonts" data-f="code" value="${esc(t.fonts.code)}" spellcheck="false"></label>
      <label>Tamanho do código<span class="rng"><input type="range" min="9" max="28" step="1" data-f="codeSize" value="${t.fonts.codeSize}"><b>${t.fonts.codeSize}px</b></span></label>
      <label>Altura da linha do código<span class="rng"><input type="range" min="1.2" max="2.2" step="0.05" data-f="lineHeight" value="${t.fonts.lineHeight}"><b>${Number(t.fonts.lineHeight).toFixed(2)}</b></span></label>
      <label class="chk"><input type="checkbox" data-f="ligatures" ${t.fonts.ligatures ? 'checked' : ''}>Ligaduras no código (=>, !=, ===)</label>
      <datalist id="aprUiFonts">${UI_FONTS.map(f => `<option value="${esc(f)}">`).join('')}</datalist><datalist id="aprCodeFonts">${CODE_FONTS.map(f => `<option value="${esc(f)}">`).join('')}</datalist>
      <p class="fnote">Vale qualquer fonte instalada no Windows: digite o nome. IBM Plex Sans e JetBrains Mono vêm com o BlueScreen. <a id="aprLocalFonts">Listar as fontes instaladas</a></p>
      <div class="fprev"><div style="font-family:${esc(cssVars(t).ui)}">Interface: Alterações locais · Último commit · Buscar em tudo</div><div style="font-family:${esc(cssVars(t).mono)};font-size:${t.fonts.codeSize}px;line-height:${t.fonts.lineHeight}">public long total(int a, int b) { return a + b; } // =&gt; != ===</div></div></div>`;
  else if (A.tab === 'forma') body = `<div class="fgrid">
      <label>Base<span class="seg"><button data-mode="dark" class="${t.mode !== 'light' ? 'on' : ''}">Escuro</button><button data-mode="light" class="${t.mode === 'light' ? 'on' : ''}">Claro</button></span></label>
      <label>Cantos arredondados<span class="rng"><input type="range" min="0" max="18" step="1" data-s="radius" value="${t.shape.radius}"><b>${t.shape.radius}px</b></span></label>
      <label>Espaço entre as ilhas<span class="rng"><input type="range" min="0" max="16" step="1" data-s="gap" value="${t.shape.gap}"><b>${t.shape.gap}px</b></span></label></div>`;
  box.innerHTML = `<div class="apr-side">
      <div class="apr-h">Predefinições</div>
      <div class="apr-list">${presets.map(p => `<div class="apr-p ${p.id === cur ? 'on' : ''}" data-id="${esc(p.id)}" tabindex="0">${swatch(p)}<span class="nm">${esc(p.name)}</span>${p.builtin ? '' : `<button class="icon-btn del" data-del="${esc(p.id)}" title="Apagar predefinição">${I.x}</button>`}</div>`).join('')}</div>
      <div class="apr-save"><input id="aprName" placeholder="Nome da predefinição" value="${esc(A.dirty ? '' : '')}" spellcheck="false"><button class="chip primary" id="aprSave">Salvar</button></div>
      <div class="apr-io"><a id="aprExport">Exportar</a><a id="aprImport">Importar</a><a id="aprReset">Restaurar padrão</a></div>
    </div>
    <div class="apr-main">
      <div class="apr-top"><div class="apr-tabs">${[['cores', 'Interface'], ['sintaxe', 'Código'], ['fontes', 'Fontes'], ['forma', 'Forma']].map(([k, l]) => `<button data-tab="${k}" class="${A.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="apr-cur">${esc(t.name || 'Personalizado')}${A.dirty ? ' (alterado)' : ''}</span><button class="icon-btn" id="aprMode" title="Trocar entre o tema claro e o escuro">${MODE_ICO}</button></div>
      <div class="apr-body">${body}</div>
    </div>`;
  bindPanel(box);
  if (A.tab === 'sintaxe') previewCode();
}
// prévia num editor de verdade (só leitura): mostra também as cores pelo significado (método, campo, constante), que o
// colorize do Monaco não aplica
let prevEd = null;
function previewCode() {
  const el = document.getElementById('aprPrev'); if (!el || !window.monaco) return;
  const src = '/** Soma as parcelas em aberto. */\n@Service\npublic class ParcelasService implements Repositorio {\n    private static final int LIMITE = 12;\n\n    public long total(List<Parcela> itens) {\n        System.out.printf("total: %d\n", itens.size());\n        return itens.stream().filter(p -> p.valor > 0).mapToLong(Parcela::valor).sum();\n    }\n}';
  if (prevEd?.getContainerDomNode() === el) return;
  prevEd?.getModel()?.dispose(); prevEd?.dispose();
  const f = A.theme.fonts;
  prevEd = monaco.editor.create(el, { model: monaco.editor.createModel(src, 'java'), readOnly: true, domReadOnly: true, minimap: { enabled: false }, lineNumbers: 'off', folding: false, glyphMargin: false,
    scrollBeyondLastLine: false, renderLineHighlight: 'none', overviewRulerLanes: 0, scrollbar: { vertical: 'hidden', horizontal: 'auto', alwaysConsumeMouseWheel: false }, contextmenu: false,
    fontFamily: cssVars(A.theme).mono, fontSize: f.codeSize, lineHeight: Math.round(f.codeSize * f.lineHeight), fontLigatures: !!f.ligatures, 'semanticHighlighting.enabled': true,
    bracketPairColorization: { enabled: true }, guides: { indentation: false }, automaticLayout: true, padding: { top: 8, bottom: 8 } });
}
function changed() { A.dirty = true; apply(A.theme); persist(); }
function bindPanel(box) {
  box.querySelectorAll('.apr-p').forEach(el => { el.onclick = (e) => { if (e.target.closest('[data-del]')) return; A.dirty = false; usePreset(el.dataset.id); }; onEnter(el, () => el.click()); });
  onClick(box, '[data-del]', (b) => { A.settings.presets = A.settings.presets.filter(p => p.id !== b.dataset.del); persist(); renderPanel(); toast('Predefinição apagada'); });
  onClick(box, '.apr-tabs button', (b) => { A.tab = b.dataset.tab; renderPanel(); });
  box.querySelector('#aprMode').onclick = toggleMode;
  // cores: seletor e campo hex andam juntos
  box.querySelectorAll('input[type=color], input.hex').forEach(inp => inp.oninput = () => {
    let val = inp.value.trim(); if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(val)) return;
    const obj = inp.dataset.p === 'ui' ? A.theme.ui : A.theme.syntax; obj[inp.dataset.k] = val;
    box.querySelectorAll(`[data-p="${inp.dataset.p}"][data-k="${inp.dataset.k}"]`).forEach(o => { if (o !== inp) o.value = o.type === 'color' ? val.slice(0, 7) : val; });
    changed(); if (A.tab === 'sintaxe') previewCode();
  });
  box.querySelectorAll('[data-f]').forEach(inp => inp.oninput = inp.onchange = () => {
    const k = inp.dataset.f; A.theme.fonts[k] = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? Number(inp.value) : inp.value.trim();
    const b = inp.parentElement.querySelector('b'); if (b) b.textContent = k === 'uiZoom' ? inp.value + '%' : k === 'codeSize' ? inp.value + 'px' : Number(inp.value).toFixed(2);
    changed(); const pv = box.querySelector('.fprev'); if (pv && inp.type !== 'range') renderPanel();
  });
  box.querySelectorAll('[data-s]').forEach(inp => inp.oninput = () => { A.theme.shape[inp.dataset.s] = Number(inp.value); inp.parentElement.querySelector('b').textContent = inp.value + 'px'; changed(); });
  onClick(box, '[data-mode]', (b) => { A.theme.mode = b.dataset.mode; changed(); renderPanel(); });
  box.querySelector('#aprSave').onclick = () => {
    const name = box.querySelector('#aprName').value.trim(); if (!name) { box.querySelector('#aprName').focus(); return toast('Dê um nome à predefinição'); }
    const id = 'u-' + name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const p = { ...clone(A.theme), id, name, builtin: false, from: id };
    A.settings.presets = [...(A.settings.presets || []).filter(x => x.id !== id), p];
    A.theme.from = id; A.theme.name = name; A.dirty = false; persist(); renderPanel(); toast(`Predefinição "${name}" salva`, 'ok');
  };
  box.querySelector('#aprExport').onclick = () => { const j = JSON.stringify({ bluescreenTheme: 1, ...A.theme }, null, 2); navigator.clipboard.writeText(j).then(() => toast('Tema copiado (JSON). Cole em Importar em outro BlueScreen.', 'ok')).catch(() => toast('Não foi possível copiar')); };
  box.querySelector('#aprImport').onclick = () => {
    const body = box.querySelector('.apr-body');
    body.innerHTML = `<div class="imp"><p>Cole o JSON de um tema exportado:</p><textarea id="aprJson" spellcheck="false"></textarea><div><button class="chip primary" id="aprDoImport">Importar</button> <button class="chip" id="aprCancel">Cancelar</button></div></div>`;
    body.querySelector('#aprCancel').onclick = renderPanel;
    body.querySelector('#aprDoImport').onclick = () => {
      try { const j = JSON.parse(body.querySelector('#aprJson').value); const t = normalize(j); t.name = j.name || 'Importado'; t.from = 'u-' + Date.now(); A.settings.presets = [...(A.settings.presets || []), { ...clone(t), id: t.from, builtin: false }]; apply(t); persist(); renderPanel(); toast('Tema importado', 'ok'); }
      catch (e) { toast('JSON inválido: ' + e.message, 'err'); }
    };
  };
  box.querySelector('#aprReset').onclick = () => { A.dirty = false; usePreset('bluescreen'); };
  const lf = box.querySelector('#aprLocalFonts'); if (lf) lf.onclick = async () => {
    try { const fonts = await window.queryLocalFonts(); const fam = [...new Set(fonts.map(f => f.family))].sort(); const fill = (id, list) => { const d = document.getElementById(id); d.innerHTML = list.map(f => `<option value="${esc(f)}">`).join(''); }; fill('aprUiFonts', fam); fill('aprCodeFonts', fam); toast(`${fam.length} fontes instaladas: comece a digitar no campo`, 'ok'); }
    catch { toast('Este ambiente não deixou listar as fontes. Digite o nome da fonte instalada.'); }
  };
}
// a Aparência é uma seção das Configurações (settings.js): ela cria o #apr e avisa quando ele aparece e some
const MODE_ICO = svg('M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z');
function open() { if (A.theme && BS.settings) BS.settings.open('aparencia'); }
function close() { if (A.open && BS.settings) BS.settings.close(); }
function mounted(on) { A.open = !!on && !!A.theme; if (A.open) renderPanel(); else { prevEd?.getModel()?.dispose(); prevEd?.dispose(); prevEd = null; } }

// ---------- registro ----------
BS.appearance = { open, close, mounted, toggle: toggleMode, use: usePreset, presets: () => allPresets(), current: () => A.theme };
BS.keys.add('Ctrl+Alt+S', () => open());
BS.actions.add([{ label: 'Aparência: temas e fontes', k: 'Ctrl+Alt+S', run: () => open(), icon: I.edit }, ...PRESETS.map(p => ({ label: 'Tema: ' + p.name, k: '', run: () => usePreset(p.id), icon: I.edit }))]);

// carrega: cópia local (já aplicada pelo index.html) e depois o que está salvo em ~/.bluescreen-lychee/settings.json
(async () => {
  let s = {};
  try { s = await api('settings'); } catch {}
  A.settings = { presets: [], dark: 'bluescreen', light: 'bluescreen-claro', ...s };
  A.theme = A.settings.theme ? normalize(A.settings.theme) : (() => { const legacy = store.get('theme', 'dark'); const p = PRESETS.find(x => x.id === (legacy === 'light' ? 'bluescreen-claro' : 'bluescreen')); const t = normalize(p); t.from = p.id; t.name = p.name; return t; })();
  if (store.get('fontSize', null) && !A.settings.theme) A.theme.fonts.codeSize = store.get('fontSize', 13);
  apply(A.theme); if (A.open) renderPanel();
  const wait = setInterval(() => { if (window.monaco) { clearInterval(wait); apply(A.theme, false); } }, 100);
})();
})();
