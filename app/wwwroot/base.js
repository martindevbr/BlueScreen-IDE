'use strict';
// ===== A base de toda a página: pedidos ao núcleo, avisos, o que fica guardado (store), o estado (S) e os ícones (I). =====
const $ = (s) => document.querySelector(s);
// pedidos ao servidor; a barra fina no topo aparece quando algum demora
let busyN = 0;
const busy = (d) => { busyN = Math.max(0, busyN + d); document.getElementById('busy').classList.toggle('on', busyN > 0); };
// Erro de um pedido: a mensagem do servidor e, em e.route / e.status / e.data, de onde veio (409 de conflito ao
// salvar, por exemplo). Erro interno (5xx), resposta que não é JSON e falta de resposta dizem a rota e o status na
// própria mensagem: "salvar falhou" sozinho não ajuda ninguém a achar o problema.
class ApiError extends Error { constructor(msg, route, status, data) { super(msg); this.route = route; this.status = status; this.data = data; } }
const api = async (p, params = {}, opt = {}) => {
  const u = new URL('/api/' + p, location.origin);
  Object.entries(params).forEach(([k, v]) => v != null && u.searchParams.set(k, v));
  const quiet = opt.quiet; if (!quiet) busy(1);
  try {
    let r; try { r = await fetch(u, opt); } catch (e) { if (e.name === 'AbortError') throw e; throw new ApiError(`sem resposta do BlueScreen (/api/${p}): ${e.message}`, p, 0); }
    if (r.status === 401) { showLogin(); throw new ApiError('login', p, 401); }
    let j; try { j = await r.json(); } catch { throw new ApiError(r.ok ? `resposta inválida do servidor (/api/${p})` : `o servidor respondeu ${r.status} ${r.statusText} em /api/${p}`.replace('  ', ' '), p, r.status); }
    if (j?.error) throw new ApiError(r.status >= 500 ? `${j.error} (/api/${p}, ${r.status})` : j.error, p, r.status, j);
    return j;
  } finally { if (!quiet) busy(-1); }
};
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// pedido POST com corpo em JSON (null: sem corpo); params vai no endereço
const apiPost = (route, body, params = {}, opt = {}) => api(route, params, { ...opt, method: 'POST', body: body == null ? undefined : JSON.stringify(body) });
const toastError = (e) => toast(e.message);
// ícone de traço: o desenho de um <path>, ou o SVG de dentro (quando começa com "<")
const svg = (d) => `<svg class="i" viewBox="0 0 24 24">${d[0] === '<' ? d : `<path d="${d}"/>`}</svg>`;
// "1 arquivo", "3 arquivos"; many: o plural que não é só um s
// caminhos do disco: a pasta do projeto pode vir com barra no fim, e o Windows não distingue maiúsculas
const joinPath = (root, rel) => root.replace(/[\\/]+$/, '') + '\\' + rel.replace(/\//g, '\\');
const tabPath = (t) => joinPath(t.project, t.path);
const pathKey = (abs) => abs.replace(/\//g, '\\').toLowerCase();
const relIn = (root, abs) => { const r = joinPath(root, ''); return pathKey(abs).startsWith(pathKey(r)) ? abs.slice(r.length).replace(/\\/g, '/') : null; };
const editorAt = (abs, virtual) => S.tabs.find(t => t.mode === 'editor' && (virtual || !t.virtual) && pathKey(tabPath(t)) === pathKey(abs));
// tamanho de arquivo por extenso: 512 B, 40 KB, 1,5 MB
const sizeText = (n) => {
  if (n == null) return '';
  const [v, u, d] = n < 1024 ? [n, 'B', 0] : n < 1048576 ? [n / 1024, 'KB', 0] : n < 1073741824 ? [n / 1048576, 'MB', 1] : [n / 1073741824, 'GB', 2];
  return v.toFixed(d).replace('.', ',') + ' ' + u;
};
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const fileName = (path) => path.split(/[\\/]/).pop();
const dirName = (path) => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
// clique em cada elemento de box que casa com o seletor: fn(elemento, evento)
const onClick = (box, selector, fn) => box.querySelectorAll(selector).forEach(el => { el.onclick = (e) => fn(el, e); });
// barra de progresso (.nt-bar): 0 a 1, ou null enquanto não se sabe quanto falta
const setBar = (bar, p) => { bar.classList.toggle('indet', p == null); bar.querySelector('i').style.width = p == null ? '' : Math.round(p * 100) + '%'; };
// andamento de uma instalação numa linha com barra, passo e registro: show pinta um passo, fail o erro
const stepsIn = (row) => {
  const bar = row.querySelector('.nt-bar'), step = row.querySelector('.nt-step'), log = row.querySelector('.nt-log');
  return {
    bar, step, log, fill: bar.querySelector('i'),
    show(j) { setBar(bar, j.progress); if (j.step) step.textContent = j.step; if (j.log) log.textContent = j.log.join('\n'); },
    fail(e) { row.dataset.st = ''; row.classList.add('err'); bar.classList.remove('indet'); step.textContent = e.message; if (e.log) log.textContent = e.log.join('\n'); },
  };
};
const byOrder = (a, b) => (a.order ?? 100) - (b.order ?? 100);
const onEnter = (el, fn) => { el.onkeydown = (e) => { if (e.key === 'Enter') fn(); }; };
// avisos empilhados; kind: 'ok' | 'err' (sem kind: neutro). Erros ficam mais tempo na tela.
// key: avisos com a mesma chave (ex.: 'font') se atualizam no lugar em vez de empilhar
const toast = (m, kind, key) => {
  const box = $('#toasts'); if (!box) return;
  if (!kind && /^(Erro|Falh|Lint falhou|Não )/i.test(String(m))) kind = 'err';
  const same = key ? [...box.children].find(x => x.dataset.key === key) : [...box.children].find(x => x.textContent === String(m));
  if (same) { same.textContent = m; same.className = 'toast' + (kind ? ' ' + kind : ''); clearTimeout(same._t); same._t = setTimeout(() => { same.classList.add('out'); setTimeout(() => same.remove(), 220); }, 1600); return; }
  const t = document.createElement('div'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = m; if (key) t.dataset.key = key;
  box.prepend(t); while (box.children.length > 4) box.lastElementChild.remove();
  t._t = setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, kind === 'err' ? 4500 : 2000);
};
// erro inesperado de script: aparece na tela em vez de sumir no console
window.addEventListener('error', (e) => { try { toast('Erro na interface: ' + (e.message || e.error), 'err'); } catch {} });
window.addEventListener('unhandledrejection', (e) => { const m = e.reason?.message; if (m && m !== 'login' && m !== 'Canceled') try { toast('Erro na interface: ' + m, 'err'); } catch {} });
const DOC = new URLSearchParams(location.search).get('doc'); // janela de documento (docMode)
const STUDIO = new URLSearchParams(location.search).has('studio'); // janela do Estúdio (studioMode)
const SD = { home: true }; // Estúdio: no início (a vitrine dos plugins) ou dentro de um plugin
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('bs.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('bs.' + k, JSON.stringify(v)); } catch {} } };

const S = {
  root: store.get('root', null), projects: [], outside: new Map(), project: null, summary: null,
  tool: 'project', changeMode: store.get('changeMode', 'working'), rev: null, changes: [], log: [],
  tabs: [], active: null, inline: store.get('inline', false), wrap: store.get('wrap', false),
  net: null, tree: {}, lintTool: '', sortRecent: store.get('sortRecent', true),
  compact: store.get('compact', true), singleClick: store.get('singleClick', false), showProjects: false, treeOpen: null, treeSel: null, walk: {}, workFiles: [], lastFiles: [],
};
function ago(ms) { if (!ms) return ''; const s = (Date.now() - ms) / 1000; if (s < 60) return 'agora'; if (s < 3600) return Math.round(s / 60) + ' min'; if (s < 86400) return Math.round(s / 3600) + ' h'; if (s < 86400 * 30) return Math.round(s / 86400) + ' d'; return new Date(ms).toLocaleDateString('pt-BR'); }
function sorted(items, dirsFirst) { const a = items.slice(); return a.sort((x, y) => (dirsFirst ? ((y.dir ? 1 : 0) - (x.dir ? 1 : 0)) : 0) || (S.sortRecent ? (y.mtime || 0) - (x.mtime || 0) : x.name.localeCompare(y.name, 'pt-BR'))); }
let monaco, editor, diffEditor, viewer = null; // viewer: 'editor' | 'diff'
const chgOf = (p) => S.changes.find(c => c.path === p);
const codeCls = (p) => { const c = chgOf(p); return c ? ' c-' + c.code : ''; }; // o CSS escreve .c-\? para casar com a classe c-?
const statHtml = (c) => (c && (c.add || c.del)) ? `<span class="stat">${c.add ? `<span class="a">+${c.add}</span>` : ''}${c.del ? `<span class="d">−${c.del}</span>` : ''}</span>` : '';
const unsavedPaths = () => new Set(S.tabs.filter(t => t.dirty).map(t => t.path));
function syncUnsaved() {
  const u = unsavedPaths();
  document.querySelectorAll('#toolBody .row.chg[data-p]').forEach(r => r.classList.toggle('unsaved', u.has(r.dataset.p)));
  document.querySelectorAll('#treeRoot .trow[data-p]').forEach(r => r.classList.toggle('unsaved', u.has(r.dataset.p)));
  const any = S.tabs.some(t => t.dirty); const act = S.active?.dirty;
  $('#stDirty').hidden = !act; $('#stDirty').className = 's dirty';
  document.title = (any ? '● ' : '') + (STUDIO ? 'Estúdio - BlueScreen' : DOC ? fileName(DOC) + ' - BlueScreen' : 'BlueScreen' + (S.project ? ' · ' + S.project.name : ''));
}

const I = {
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>'),
  grip: svg('<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>'),
  open: svg('M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
  newp: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v6M9 14h6"/>'),
  diff: svg('M12 3v18M3 7h6v10H3zM15 7h6v10h-6z'),
  commit: svg('<circle cx="12" cy="12" r="3"/><path d="M3 12h6M15 12h6"/>'),
  local: svg('M12 20V10M6 20v-4M18 20v-7'),
  hist: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  explorer: svg('M3 5h18v14H3zM3 9h18'),
  edit: svg('M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'),
  lint: svg('M20 6 9 17l-5-5'),
  x: svg('M6 6l12 12M18 6 6 18'),
  present: svg('M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3'),
  refresh: svg('<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>'),
  pkg: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  ext: svg('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'),
  plug: svg('M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  changes: svg('<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="9" r="2.5"/><path d="M6 8.5v7M18 11.5c0 3-3 4-6 4H8.5"/>'),
  problems: svg('M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01'),
  terminal: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  cog: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  trash: svg('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6'),
  fetch: svg('<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 9.5"/><path d="M12 11v9M8.5 16.5 12 20l3.5-3.5"/>'),
  panel: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>'),
  play: svg('M7 5l12 7-12 7z'),
  up: svg('M12 19V5M5 12l7-7 7 7'),
  plus: svg('M12 5v14M5 12h14'),
  minus: svg('M5 12h14'),
  chevDown: svg('M6 9l6 6 6-6'),
  chevLeft: svg('M15 6l-6 6 6 6'),
  chevRight: svg('M9 6l6 6-6 6'),
};
const SEARCH_ICO = I.search;
const copyText = (t) => navigator.clipboard.writeText(t).then(() => toast('Copiado')).catch(() => toast('Não foi possível copiar'));
const reveal = (p) => api('reveal', { path: p }).catch(toastError);
const absPath = (rel) => joinPath(S.project.path, rel);
