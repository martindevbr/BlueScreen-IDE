'use strict';
// ===== Plugins: a API que os plugins usam (window.BS) =====
// O ui.js de cada plugin roda nesta página, dentro de function (bs, plugin) { ... }, e enxerga tudo o que está
// declarado aqui (S, api, $, esc, toast, store, I, TI, monaco, editor, openFile...). Além disso, registra-se nos
// pontos de extensão abaixo: painéis (tools), teclas (keys), ações do Buscar em tudo (actions), status bar (status),
// cards e botões do resumo (dashboard), dicas (hints), painéis na área do editor (ui.panel) e ganchos (hooks).
// Funções do núcleo declaradas com "function" também podem ser substituídas: window.renderTree = function () { ... }.
const keyName = (k) => k.length === 1 ? k.toUpperCase() : k;
// tecla física (e.code) para letras e números: Alt+7 e Ctrl+P funcionam em qualquer layout (ABNT2, AltGr...)
const keyBase = (e) => /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : keyName(e.key);
const keyCombo = (e) => (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + keyBase(e);
function normCombo(s) {
  s = String(s).trim(); const plus = s === '+' || s.endsWith('++'); // "Ctrl++": a tecla é o próprio +
  const parts = (plus ? s.slice(0, -1) : s).split('+').map(x => x.trim()).filter(Boolean); const key = plus ? '+' : (parts.pop() || ''); const mods = new Set(parts.map(p => p.toLowerCase()));
  return (mods.has('ctrl') || mods.has('cmd') || mods.has('meta') ? 'Ctrl+' : '') + (mods.has('alt') ? 'Alt+' : '') + (mods.has('shift') ? 'Shift+' : '') + keyName(key);
}
// o que cada plugin registra enquanto o ui.js dele roda (painéis, teclas, ações, status, cards, ganchos, balão):
// BS.plugins.reload(id) desfaz tudo isso antes de rodar o ui.js de novo, sem recarregar a página
// entrada da lista que veio do núcleo: "settings" é o formulário do plugin.json, mas na página plugin.settings é a
// API das configurações; o formulário fica em settingsSchema (como o cofre, que vem como vaultKeys)
function entryOf(n, into) {
  const p = into || {}; const schema = Array.isArray(n.settings) ? n.settings : (p.settingsSchema || []);
  Object.assign(p, n, { settingsSchema: schema }, pluginApi(n.id));
  return p;
}
function own(kind, item, id) {
  const cur = id || (BS.plugins && BS.plugins.current); if (!cur) return item;
  const o = BS.plugins.owned[cur] = BS.plugins.owned[cur] || {};
  (o[kind] = o[kind] || []).push(item);
  return item;
}
const KEYMAP = { to: {}, back: {} };
function keymapLoad(m) { KEYMAP.to = m || {}; KEYMAP.back = Object.fromEntries(Object.entries(KEYMAP.to).map(([a, b]) => [b, a])); }
keymapLoad(store.get('keymap', null));
const BS = window.BS = {
  version: null, S, state: S, api, $, esc, toast, store, I, TI, treeIcon, fmtDate, ago, daysAgo, statHtml, copyText, reveal, absPath, showMenu, closeMenu,
  openFile, openTool, setTool, renderTool, renderStrip, renderTree, renderDashboard, refreshProject, refreshAll, selectProject, revealAt, openOutside, openVirtual: (k, n, c, l, ln, t) => openVirtual(k, n, c, l, ln, t, false), openSearch, present, save, saveAll, runLint, lintAll, quickProject,
  lite: { get on() { return isLite(); }, set: (v) => setLite(v) },
  editorPrefs: { get: () => editorPrefs(), set: (k, v) => setEditorPref(k, v), reset() { store.set('editorPrefs', {}); applyEditorPrefs(); }, defaults: EDITOR_PREFS },
  get editor() { return editor; }, get diffEditor() { return diffEditor; }, get monaco() { return monaco; }, get viewer() { return viewer; },
  // painéis da barra da esquerda: { id, title, icon, key: 'Alt+5', order, render(), bottom?, toggle?() }
  tools: {
    defs: new Map(),
    register(def) {
      if (!def || !def.id || !def.title) throw new Error('tool precisa de id e title');
      // painel de plugin: de qual plugin é (a tela de configuração do Cofre usa isso)
      if (BS.plugins.current && !def.plugin) def.plugin = BS.plugins.current;
      BS.tools.defs.set(def.id, def);
      if (def.key) {
        // atalho repetido: fica com quem registrou por último (os plugins carregam depois dos painéis embutidos);
        // o outro painel perde o atalho em vez de os dois disputarem a tecla
        const k = normCombo(def.key);
        for (const d of BS.tools.defs.values()) if (d !== def && d.baseKey && normCombo(d.baseKey) === k) { console.warn(`atalho ${def.key}: fica com ${def.title}, sai de ${d.title}`); d.baseKey = d.key = undefined; }
      }
      def.baseKey = def.key;
      toolKeys();
      if (def.plugin) own('tools', def.id, def.plugin);
      return def;
    },
    get: (id) => BS.tools.defs.get(id) || null,
    // ordem da barra: a que o usuário arrumou (segurando um ícone), e os painéis novos pela order de cada um
    list: () => {
      const o = store.get('stripOrder', null), pos = o ? [...o.top, ...o.bottom] : [];
      const rank = (d) => { const i = pos.indexOf(d.id); return i >= 0 ? i : 1000 + (d.order ?? 100); };
      return [...BS.tools.defs.values()].sort((a, b) => o ? rank(a) - rank(b) : (a.order ?? 100) - (b.order ?? 100));
    },
  },
  // teclas: add('Ctrl+F9', fn); o fn devolve false para não tratar
  keys: { map: new Map(), add(combo, fn) { const k = normCombo(combo); BS.keys.map.set(k, fn); own('keys', [k, fn]); }, remove(combo) { BS.keys.map.delete(normCombo(combo)); }, get: (combo) => BS.keys.map.get(combo) || null,
    // teclas trocadas pelo usuário (Configurações › Teclas de atalho): { padrão: nova }, em store 'keymap'
    norm: (combo) => normCombo(combo), combo: (e) => keyCombo(e), custom: () => ({ ...KEYMAP.to }), label: (combo) => KEYMAP.to[normCombo(combo)] || combo,
    rebind(base, to) { const m = { ...KEYMAP.to }; base = normCombo(base); if (to && normCombo(to) !== base) m[base] = normCombo(to); else delete m[base]; keymapLoad(m); store.set('keymap', m); renderStrip(); },
    resetAll() { keymapLoad({}); store.set('keymap', {}); renderStrip(); } },
  // ganchos: on/run (avisos) e filter/apply (transformam um valor, ex.: marcas da árvore, itens de menu)
  hooks: {
    ons: {}, filters: {},
    on(name, fn) { (BS.hooks.ons[name] = BS.hooks.ons[name] || []).push(fn); own('ons', [name, fn]); },
    run(name, ...a) { for (const fn of BS.hooks.ons[name] || []) { try { fn(...a); } catch (e) { console.error('hook ' + name, e); } } },
    filter(name, fn) { (BS.hooks.filters[name] = BS.hooks.filters[name] || []).push(fn); own('filters', [name, fn]); },
    apply(name, value, ...a) { for (const fn of BS.hooks.filters[name] || []) { try { const r = fn(value, ...a); if (r !== undefined) value = r; } catch (e) { console.error('filter ' + name, e); } } return value; },
  },
  actions: { items: [], add(list) { const l = Array.isArray(list) ? list : [list]; BS.actions.items.push(...l); l.forEach(a => own('actions', a)); }, list: () => BS.actions.items },
  // item na status bar: add({ id, title, onclick }) devolve o <span>; o plugin preenche textContent/className
  status: {
    add({ id, title, onclick, html }) {
      const el = document.createElement('span'); el.className = 's'; if (id) el.id = id; if (title) el.title = title; if (html) el.innerHTML = html; el.hidden = true;
      if (onclick) el.onclick = onclick; $('#stDirty').before(el); return own('els', el);
    },
  },
  // resumo do projeto: card({ id, order, wide, html(), bind(el) }) e action({ label, icon, go, title })
  dashboard: { cards: [], actions: [], card(c) { BS.dashboard.cards.push(own('cards', c)); }, action(a) { BS.dashboard.actions.push(own('dashActions', a)); } },
  hints: [],
  // painel na área do editor, abaixo do código: entra no dock como uma aba (ver dock.js), como o console de build
  ui: { panel(html) { $('#problems').insertAdjacentHTML('beforebegin', html); return own('els', $('#problems').previousElementSibling); } },
  plugins: {
    list: [], dirs: [], defs: new Map(), owned: {},
    // desfaz o que o plugin registrou nesta página (e roda o que ele pediu em plugin.onUnload)
    dispose(id) {
      const o = BS.plugins.owned[id] || {}; delete BS.plugins.owned[id];
      for (const fn of o.unload || []) { try { fn(); } catch (e) { console.error('plugin ' + id + ' onUnload', e); } }
      for (const t of o.tools || []) {
        const d = BS.tools.defs.get(t); if (!d || d.plugin !== id) continue;
        if (d.toggle) { try { d.toggle(false); } catch {} }
        BS.tools.defs.delete(t);
        if (S.tool === t) { S.tool = 'project'; renderTool(); }
      }
      for (const [k, fn] of o.keys || []) if (BS.keys.map.get(k) === fn) BS.keys.map.delete(k);
      const drop = (list, items) => (items || []).forEach(x => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); });
      drop(BS.actions.items, o.actions); drop(BS.dashboard.cards, o.cards); drop(BS.dashboard.actions, o.dashActions);
      for (const [n, fn] of o.ons || []) drop(BS.hooks.ons[n] || [], [fn]);
      for (const [n, fn] of o.filters || []) drop(BS.hooks.filters[n] || [], [fn]);
      for (const el of o.els || []) el.remove();
      for (const b of o.bubbles || []) if (BS.bubble) BS.bubble.unregister(b);
      for (const pg of o.pages || []) if (BS.pages) BS.pages.unregister(pg);
      if (BS.settings) BS.settings.dropPlugin(id);
      document.querySelectorAll(`style[data-plugin="${CSS.escape(id)}"]`).forEach(s => s.remove());
      BS.plugins.defs.delete(id);
      toolKeys(); renderStrip();
      return o;
    },
    // recarrega um plugin sem recarregar a página: relê a lista no núcleo, desfaz o que ele tinha registrado e roda
    // o ui.js novo. Devolve a entrada da lista ({ loaded, error, ... })
    async reload(id) {
      const r = await api('plugins', {}, { method: 'POST', body: JSON.stringify({ reload: true }) });
      // atualiza as entradas da lista no lugar (os outros plugins guardam a referência); erro da página só sai do recarregado
      for (const n of r.plugins || []) {
        const cur = BS.plugins.list.find(x => x.id === n.id);
        if (!cur) { BS.plugins.list.push(entryOf(n)); continue; }
        const pageErr = cur.id !== id && cur.error && !n.error ? cur.error : null;
        entryOf(n, cur); if (pageErr) cur.error = pageErr;
      }
      BS.plugins.list = BS.plugins.list.filter(x => (r.plugins || []).some(n => n.id === x.id));
      BS.plugins.dirs = r.dirs || BS.plugins.dirs;
      const p = BS.plugins.list.find(x => x.id === id);
      if (p) p.loaded = false;
      const old = BS.plugins.dispose(id);
      let dash = !!(old.cards && old.cards.length);
      if (p && p.enabled && !p.error && p.ui) {
        await new Promise((ok) => { const s = document.createElement('script'); s.src = door.url('/plugins/' + encodeURIComponent(id) + '.js?v=' + encodeURIComponent(p.version || '') + '&t=' + Date.now()); s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); p.error = 'o script da interface não carregou'; ok(); }; document.head.appendChild(s); });
        const fn = BS.plugins.defs.get(id);
        if (fn && !p.error) {
          Object.assign(p, pluginApi(id));
          BS.plugins.current = id;
          try { fn(BS, p); p.loaded = true; } catch (e) { p.error = 'interface: ' + e.message; console.error('plugin ' + id, e); BS.plugins.current = null; BS.plugins.dispose(id); }
          BS.plugins.current = null;
        }
      }
      dash = dash || !!((BS.plugins.owned[id] || {}).cards || []).length;
      renderStrip(); if (S.tool && !(BS.tools.get(S.tool) || {}).toggle) renderTool();
      if (dash && !S.active) renderDashboard();
      BS.hooks.run('plugin:reload', id, p);
      return p;
    },
    define(id, fn) { BS.plugins.defs.set(id, fn); },
    // lê a lista do servidor, carrega o script de cada plugin ligado e roda o ui.js de cada um, na ordem
    async load(pre) {
      let r = pre ? { plugins: pre } : null;
      try { r = await api('plugins'); } catch (e) { if (!r) { toast('Plugins: ' + e.message); r = { plugins: [] }; } }
      BS.plugins.list = (r.plugins || []).map(n => entryOf(n)); BS.plugins.dirs = r.dirs || []; BS.plugins.config = r.config || '';
      // todos juntos, e rodam na ordem. Com a marca do núcleo no endereço, o navegador guarda o que já leu e compilou
      await Promise.all(BS.plugins.list.filter(x => x.enabled && !x.error && x.ui).map((p) => {
        const at = '/plugins/' + encodeURIComponent(p.id) + '.js', mark = (r.marks || {})[p.id];
        return new Promise((ok) => { const s = document.createElement('script'); s.async = false; s.src = mark ? at + '?m=' + mark : door.url(at + '?t=' + Date.now()); s.onload = ok; s.onerror = () => { p.error = 'o script da interface não carregou'; ok(); }; document.head.appendChild(s); });
      }));
      for (const p of BS.plugins.list) {
        const fn = BS.plugins.defs.get(p.id); if (!fn || !p.enabled || p.error) continue;
        Object.assign(p, pluginApi(p.id));
        BS.plugins.current = p.id;
        try { fn(BS, p); p.loaded = true; } catch (e) { p.error = 'interface: ' + e.message; console.error('plugin ' + p.id, e); }
        BS.plugins.current = null;
      }
    },
  },
};
BS.define = BS.plugins.define;
BS.doc = DOC;
BS.footer = FOOTER;

// ----- o que cada plugin recebe em `plugin` (e em BS.plugin(id)): pasta de dados e serviços do núcleo -----
// Sem servidor próprio, um plugin guarda atributos (data), tokens cifrados (secrets), configurações declaradas no
// plugin.json (settings), arquivos (files), roda programas (exec/spawn) e faz HTTP de qualquer lugar (fetch).
// Tudo fica em ~/.bluescreen-lychee/plugin-data/<id>, que sobrevive a atualizar e reinstalar o plugin.
function pluginApi(id) {
  const q = (extra) => ({ plugin: id, ...extra });
  const post = (path, body, extra) => api(path, q(extra), { method: 'POST', body: JSON.stringify(body || {}) });
  const fileUrl = (path) => door.url('/api/plugin/files?plugin=' + encodeURIComponent(id) + '&path=' + encodeURIComponent(path));
  const data = {
    get: async (key, def) => { const v = (await api('plugin/data', q({ key }))).value; return v == null ? def : v; },
    all: async () => (await api('plugin/data', q())).values,
    set: (key, value) => post('plugin/data', { key, value: value === undefined ? null : value }),
    merge: (values) => post('plugin/data', { values }),
    remove: (key) => post('plugin/data', { key, value: null }),
    clear: () => post('plugin/data', { clear: true }),
  };
  const secrets = {
    get: async (key) => (await api('plugin/secrets', q({ key }))).value,
    set: (key, value) => post('plugin/secrets', { key, value: value == null || value === '' ? null : String(value) }),
    remove: (key) => post('plugin/secrets', { key, value: null }),
    keys: async () => (await api('plugin/secrets', q())).keys,
    has: async (key) => (await api('plugin/secrets', q())).keys.includes(key),
  };
  const settings = {
    // valores das configurações (com os padrões do plugin.json); os campos secretos ficam em secrets.get(key)
    get: async (key) => { const v = (await api('plugin/settings', q())).values; return key ? v[key] : v; },
    set: async (values) => { const r = await post('plugin/settings', { values }); BS.hooks.run('plugin:settings:' + id, r.values); return r.values; },
    open: () => pluginSettings(id),
    onChange: (fn) => BS.hooks.on('plugin:settings:' + id, fn),
  };
  const files = {
    // as: 'text' (padrão), 'json', 'blob' ou 'arrayBuffer'
    async read(path, as = 'text') {
      const r = await fetch(fileUrl(path)); if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error || m; } catch {} throw new Error(m); }
      return as === 'json' ? r.json() : as === 'blob' ? r.blob() : as === 'arrayBuffer' ? r.arrayBuffer() : r.text();
    },
    async write(path, content) {
      const body = typeof content === 'string' || content instanceof Blob || content instanceof ArrayBuffer || ArrayBuffer.isView(content) ? content : JSON.stringify(content, null, 2);
      return api('plugin/files', q({ path }), { method: 'POST', body });
    },
    list: async (path = '') => (await api('plugin/files', q({ path, list: 1 }))).entries,
    remove: (path) => post('plugin/files', {}, { path, delete: 1 }),
    exists: async (path) => { const parts = path.replace(/\\/g, '/').split('/'); const name = parts.pop(); try { return (await files.list(parts.join('/'))).some(e => e.name === name); } catch { return false; } },
    url: fileUrl,
  };
  // rodar um programa e esperar: exec('git', ['status'], { cwd, env, stdin, timeout }) -> { ok, code, out, err }
  const exec = (program, args = [], opt = {}) => post('plugin/exec', { program, args, ...opt });
  // processo longo: spawn('npm', ['run', 'dev'], { cwd, onData(texto, 'out'|'err'), onExit(code) }) devolve
  // { id, write(texto), close(), kill(), done } (done: Promise com o código de saída)
  function spawn(program, args = [], opt = {}) { return post('plugin/proc', { action: 'start', program, args, cwd: opt.cwd, env: opt.env, label: opt.label }).then(r => follow(r.id, opt)); }
  function follow(pid, opt = {}) {
    let stop = false;
    const h = {
      id: pid,
      write: (text) => post('plugin/proc', { action: 'input', id: pid, text }),
      close: () => post('plugin/proc', { action: 'input', id: pid, text: '', close: true }),
      kill: () => post('plugin/proc', { action: 'kill', id: pid }),
      detach: () => { stop = true; },
    };
    h.done = (async () => {
      let since = 0;
      for (;;) {
        if (stop) return null;
        let r;
        try { r = await fetch('/api/plugin/proc?' + new URLSearchParams({ plugin: id, id: pid, since, wait: 25000 })).then(x => x.json()); }
        catch { await new Promise(ok => setTimeout(ok, 1000)); continue; }
        if (r.error) throw new Error(r.error);
        for (const c of r.chunks || []) { try { opt.onData && opt.onData(c.t, c.s); } catch (e) { console.error(e); } }
        since = r.next;
        if (r.done) { try { opt.onExit && opt.onExit(r.code); } catch (e) { console.error(e); } return r.code; }
      }
    })();
    return h;
  }
  const procs = {
    // os processos do plugin que ainda existem (inclusive os que a página perdeu ao recarregar)
    list: async () => (await api('plugin/proc', q({ list: 1 }))).procs,
    attach: (pid, opt) => follow(pid, opt),
  };
  // HTTP sem CORS: fetch(url, { method, headers, body | json, as: 'base64', timeout }); `{{secret:nome}}` em url,
  // headers e corpo é trocado pelo segredo no núcleo. Devolve { status, ok, headers, body, json(), bodyBase64 }
  async function http(url, opt = {}) {
    const r = await post('plugin/fetch', { url, ...opt, json: opt.json === undefined ? undefined : opt.json });
    r.text = () => r.body || ''; r.json = () => JSON.parse(r.body || 'null');
    return r;
  }
  // cofre da IDE: o plugin usa {{vault:nome}} no fetch (só nos sites liberados) e nunca vê o valor
  const vault = {
    status: async () => (await api('vault/status', q())).items,
    has: async (key) => (await api('vault/status', q())).items.some(i => i.key === key && i.exists && i.granted),
    // abre o Cofre no pedido deste plugin (criar o segredo ou liberar)
    request: (key) => BS.vault ? BS.vault.open({ plugin: id, key }) : toast('Cofre indisponível'),
  };
  const info = () => api('plugin/info', q());
  const wipe = () => post('plugin/info', { wipe: true });
  // o que o plugin precisa desfazer quando for recarregado ou desligado sem recarregar a página: setInterval,
  // addEventListener na janela, elementos postos direto no document
  const onUnload = (fn) => { if (typeof fn === 'function') own('unload', fn, id); };
  return { data, secrets, settings, files, exec, spawn, procs, fetch: http, vault, info, wipe, onUnload };
}
BS.plugin = (id) => { const p = BS.plugins.list.find(x => x.id === id) || { id }; return Object.assign({}, p, pluginApi(id)); };
