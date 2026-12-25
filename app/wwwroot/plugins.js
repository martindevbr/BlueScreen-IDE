'use strict';
// ===== O painel Plugins: ligar, configurar, remover; e as abas que não são arquivos do projeto. =====
// configurações que o plugin declara no plugin.json: um formulário na aba Plugins, sem o plugin desenhar nada
async function pluginSettings(id) {
  const p = BS.plugins.list.find(x => x.id === id) || { id, name: id };
  let cur; try { cur = await api('plugin/settings', { plugin: id }); } catch (e) { return toast(e.message); }
  const fields = cur.schema || [];
  if (!fields.length) return toast(`${p.name} não tem configurações`);
  const secret = (f) => f.type === 'secret' || f.type === 'password';
  const field = (f, i) => {
    const v = cur.values[f.key], nm = `name="f${i}"`, help = f.help ? `<small class="pl-help">${esc(f.help)}</small>` : '';
    const label = esc(f.label || f.key);
    if (f.type === 'bool' || f.type === 'boolean') return `<label class="fld pl-chk"><span><input type="checkbox" ${nm} ${v ? 'checked' : ''}> ${label}</span>${help}</label>`;
    if (f.type === 'select') return `<label class="fld">${label}<select ${nm}>${(f.options || []).map(o => { const ov = typeof o === 'object' ? o.value : o, ol = typeof o === 'object' ? (o.label ?? o.value) : o; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>${help}</label>`;
    if (f.type === 'textarea') return `<label class="fld">${label}<textarea ${nm} rows="4" spellcheck="false" placeholder="${esc(f.placeholder || '')}">${esc(v ?? '')}</textarea>${help}</label>`;
    if (secret(f)) {
      const set = cur.secretSet && cur.secretSet[f.key];
      return `<label class="fld">${label}<span class="line"><input type="password" ${nm} autocomplete="off" spellcheck="false" placeholder="${set ? '•••••••• (guardado; deixe vazio para manter)' : esc(f.placeholder || '')}">${set ? `<button type="button" class="chip" data-clear="${i}">Apagar</button>` : ''}</span>${help}</label>`;
    }
    return `<label class="fld">${label}<input type="${f.type === 'number' ? 'number' : 'text'}" ${nm} spellcheck="false" autocomplete="off" value="${esc(v ?? '')}" placeholder="${esc(f.placeholder || '')}">${help}</label>`;
  };
  dialog('plSet', `<div class="dlg-hd">${plugIcon(p, 'dlg-ic')}<div><h3>${esc(p.name)}</h3><p>Configurações do plugin. Tokens e senhas ficam cifrados neste PC.</p></div></div>
    <form id="plSetF" class="pl-form">${fields.map(field).join('')}</form>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" id="plSetOk">Salvar</button></div>`, (el) => {
    const form = el.querySelector('#plSetF'), cleared = new Set();
    el.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => { cleared.add(+b.dataset.clear); const inp = form.elements['f' + b.dataset.clear]; inp.placeholder = 'será apagado ao salvar'; inp.value = ''; b.remove(); });
    const go = async () => {
      const values = {};
      fields.forEach((f, i) => {
        const inp = form.elements['f' + i]; if (!inp) return;
        if (secret(f)) { if (inp.value) values[f.key] = inp.value; else if (cleared.has(i)) values[f.key] = null; return; }
        values[f.key] = f.type === 'bool' || f.type === 'boolean' ? inp.checked : f.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
      });
      try { const r = await api('plugin/settings', { plugin: id }, { method: 'POST', body: JSON.stringify({ values }) }); el.hidden = true; toast('Configurações salvas', 'ok'); BS.hooks.run('plugin:settings:' + id, r.values); }
      catch (e) { toast(e.message); }
    };
    el.querySelector('#plSetOk').onclick = go;
    form.onsubmit = (e) => { e.preventDefault(); go(); };
    form.querySelector('input,select,textarea')?.focus();
  });
}
BS.pluginSettings = pluginSettings; // janela de documento: os módulos deixam de lado o que é só da IDE (atualização, servidores, dependências)

// código que não é um arquivo do projeto (o JDK que o depurador mostra, node:internal...): aba só de leitura, sem
// trocar de projeto nem passar pelo servidor de linguagem. key identifica a origem; title vai na dica da aba
// core: aberta pelo próprio núcleo (código do JDK no depurador, desminificado), que conta como arquivo e fica aberta;
// a de plugin (BS.openVirtual) é uma tela e fecha ao sair dela, como as do bs.pages
function openVirtual(key, name, content, lang, line, title, core = true) {
  ensureEditors();
  const k = 'virtual:' + key; let tab = S.tabs.find(t => t.key === k);
  if (!tab) {
    tab = { key: k, path: name, title: title || name, mode: 'editor', virtual: true, coreVirtual: !!core, editable: false, project: S.project ? S.project.path : '', lang: lang || langOf(name) };
    tab.model = monaco.editor.createModel(content, tab.lang, monaco.Uri.parse('bs-virtual:/' + encodeURIComponent(key)));
    tab.saved = content; tab.model._tab = tab; S.tabs.push(tab);
  }
  activate(tab);
  if (line) revealAt(editor, line);
  return tab;
}
// abre outro projeto/pasta (ex.: a raiz do checkout) e vai ao arquivo e linha; não espera o Git/SVN da pasta nova
async function openOutside(root, rel, line) {
  if (!root || !rel) return;
  selectProject(root);
  for (let i = 0; i < 100 && (!S.project || S.project.path !== root); i++) await new Promise(r => setTimeout(r, 20));
  await openFile(rel, 'editor', line);
}

// ----- painéis do núcleo -----
BS.tools.register({ id: 'project', title: 'Projeto', icon: I.open, key: 'Alt+1', order: 10, render: renderProject });
// Alterações junta o que não foi commitado, o histórico e o comparar (vcs.js); a tela grande dele é a aba fixa de changes.js
BS.tools.register({ id: 'changes', title: 'Alterações', icon: I.changes, key: 'Alt+2', order: 20, render: () => renderChanges() });
BS.tools.register({ id: 'problems', title: 'Problemas', icon: I.problems, key: 'Alt+4', order: 80, bottom: true, render() {}, toggle(open) { $('#problems').hidden = open === true ? false : !$('#problems').hidden; } });
BS.tools.register({ id: 'plugins', title: 'Plugins', icon: I.plug, key: 'Alt+7', order: 1000, bottom: true, render: renderPlugins });

// ----- aba Plugins (Alt+7): ligar/desligar, erros, pastas -----
function renderPlugins() {
  const body = $('#toolBody'); const list = BS.plugins.list;
  $('#toolSub').textContent = `${list.filter(p => p.enabled && !p.error).length} de ${list.length}`;
  $('#toolActions').innerHTML = `<button class="icon-btn" id="plDir" title="Abrir a pasta dos seus plugins">${I.explorer}</button><button class="icon-btn" id="plReload" title="Recarregar plugins">${I.refresh}</button>`;
  $('#plReload').onclick = () => pluginsPost({ reload: true });
  $('#plDir').onclick = () => reveal(BS.plugins.dirs[1] || BS.plugins.dirs[0]);
  // no topo, a faixa do cofre de credenciais (vault.js); depois um cartão por plugin: ícone, nome, descrição (duas
  // linhas; "mais" abre o resto) e o interruptor à direita
  const vault = BS.vault ? BS.vault.banner() : '';
  body.innerHTML = vault + (list.length ? `<div class="plugs">${list.map(p => `<div class="plug ${p.enabled ? '' : 'off'} ${p.error ? 'bad' : ''}" data-id="${esc(p.id)}">
      ${plugIcon(p)}
      <div class="tx"><div class="nm" style="--side:${pluginButtons(p).length + (p.settingsSchema && p.settingsSchema.length ? 1 : 0) + (p.user ? 1 : 0)}"><span class="pl-name">${esc(p.name)}</span></div>
        ${p.description ? `<div class="ds">${esc(p.description)}</div><button class="pl-more" hidden>mais</button>` : ''}
        ${p.requires && p.requires.length ? `<div class="pl-req">Precisa de: ${p.requires.map(esc).join(', ')}</div>` : ''}
        ${p.error ? `<div class="er">${esc(p.error)}</div>` : ''}</div>
      <div class="pl-side">${pluginButtons(p).map((b, i) => `<button class="icon-btn pl-btn" data-b="${i}" title="${esc(b.label)}">${b.icon || I.plug}</button>`).join('')}${p.settingsSchema && p.settingsSchema.length ? `<button class="icon-btn pl-cfg" title="Configurações de ${esc(p.name)}">${I.gear}</button>` : ''}${p.user ? `<button class="icon-btn pl-del" title="Remover ${esc(p.name)}">${TRASH_ICON}</button>` : ''}<button class="sw2 ${p.enabled ? 'on' : ''}" role="switch" aria-checked="${p.enabled}" title="${p.enabled ? 'Desligar' : 'Ligar'} ${esc(p.name)}"><span class="kn"></span></button></div></div>`).join('')}</div>` : '<div class="empty">Nenhum plugin instalado.</div>');
  if (BS.vault) { BS.vault.bindBanner(body); BS.vault.refresh().catch(() => {}); }
  body.querySelectorAll('.plug').forEach(el => {
    const p = list.find(x => x.id === el.dataset.id), sw = el.querySelector('.sw2');
    sw.onclick = () => { if (sw.disabled) return; sw.disabled = true; sw.classList.toggle('on'); sw.classList.add('busy'); sw.setAttribute('aria-checked', String(!p.enabled)); setTimeout(() => pluginsPost({ id: p.id, enabled: !p.enabled }), 180); };
    const cfg = el.querySelector('.pl-cfg'); if (cfg) cfg.onclick = () => pluginSettings(p.id);
    const del = el.querySelector('.pl-del'); if (del) del.onclick = () => pluginRemove(p);
    const btns = pluginButtons(p); el.querySelectorAll('.pl-btn').forEach(b => b.onclick = () => btns[+b.dataset.b].action());
    const more = el.querySelector('.pl-more');
    if (more) more.onclick = () => { const open = el.classList.toggle('open'); more.textContent = open ? 'menos' : 'mais'; };
    el.oncontextmenu = (e) => pluginMenu(e, p);
  });
  plugClamp(body);
  // a loja (plugstore.js): versão e "Atualizar" nos instalados; o catálogo fica na aba fixa do painel
  if (BS.pluginStore) BS.pluginStore.decorate(body);
}
// menu do botão direito de um plugin instalado (painel Plugins e lista de instalados da loja)
function pluginMenu(e, p) {
  showMenu(e, [{ label: p.enabled ? 'Desligar' : 'Ligar', action: () => pluginsPost({ id: p.id, enabled: !p.enabled }) }, '-', { label: 'Mostrar pasta', icon: I.explorer, action: () => reveal(p.path) },
      ...(p.settingsSchema && p.settingsSchema.length ? [{ label: 'Configurações…', icon: I.gear, action: () => pluginSettings(p.id) }] : []),
      ...(BS.vault && p.vaultKeys && p.vaultKeys.length ? [{ label: 'Cofre…', icon: VAULT_ICON, action: () => BS.vault.open({ plugin: p.id, key: p.vaultKeys[0].key }) }] : []),
      { label: 'Pasta de dados', icon: I.explorer, action: async () => { try { const i = await api('plugin/info', { plugin: p.id }, { method: 'POST', body: '{}' }); if (!i.exists) return toast(`${p.name} ainda não guardou nada`); reveal(i.dataDir); } catch (e) { toast(e.message); } } },
      { label: 'Apagar dados do plugin…', icon: I.x, action: () => pluginWipe(p) }, ...(BS.pluginStore ? BS.pluginStore.menu(p) : []),
      ...(p.user ? ['-', { label: 'Remover…', icon: TRASH_ICON, action: () => pluginRemove(p) }] : []),
      ...(() => { const b = pluginButtons(p); return b.length ? ['-', ...b] : []; })()], `${p.name} v${p.version}`);
}
// ícone do plugin: a imagem do plugin.json ou, sem ela, um padrão com as iniciais numa cor tirada do id
function plugIcon(p, cls = '') {
  if (typeof p.icon === 'string' && /^data:image\/(svg\+xml|png|jpeg|webp);base64,/.test(p.icon)) return `<span class="pl-icon ${cls}"><img src="${esc(p.icon)}" alt="" draggable="false"></span>`;
  let h = 0; for (const c of String(p.id || p.name || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const words = String(p.name || p.id || '').replace(/\(.*?\)/g, ' ').split(/[\s_-]+/).filter(w => /^[\p{L}\p{N}]/u.test(w));
  const ini = (words.length > 1 ? [...words[0]][0] + [...words[1]][0] : [...(words[0] || '?')][0]).toUpperCase();
  return `<span class="pl-icon def ${cls}" style="--h:${h % 360}">${esc(ini)}</span>`;
}
// descrição em duas linhas: o "mais" só aparece quando o texto não cabe (e é refeito quando o painel muda de largura)
function plugClamp(body) {
  const fit = () => body.querySelectorAll('.plug').forEach(el => {
    const ds = el.querySelector('.ds'), more = el.querySelector('.pl-more'); if (!ds || !more || el.classList.contains('open')) return;
    more.hidden = ds.scrollHeight <= ds.clientHeight + 1;
  });
  fit();
  if (!body._plugRO && window.ResizeObserver) { body._plugRO = new ResizeObserver(() => { if (S.tool === 'plugins') fit(); }); body._plugRO.observe(body); }
}
BS.plugIcon = plugIcon;
const VAULT_ICON = '<svg class="i" viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 21 2M16 7l3 3M14 9l2 2"/></svg>';
// apaga ~/.bluescreen-lychee/plugin-data/<id>: atributos, tokens, configurações e arquivos
function pluginWipe(p) {
  dialog('plWipe', `<div class="dlg-hd"><span class="dlg-ic del">${I.x}</span><div><h3>Apagar os dados de ${esc(p.name)}?</h3><p>Atributos, tokens, configurações e arquivos que o plugin guardou. O plugin continua instalado.</p></div></div>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip danger" id="plWipeOk">Apagar</button></div>`, (el) => {
    el.querySelector('#plWipeOk').onclick = async () => {
      try { await api('plugin/info', { plugin: p.id }, { method: 'POST', body: JSON.stringify({ wipe: true }) }); el.hidden = true; toast('Dados apagados', 'ok'); BS.hooks.run('plugin:settings:' + p.id, {}); }
      catch (e) { toast(e.message); }
    };
  });
}
// botões extras no cartão de um plugin, vindos de outros plugins (o IAMaker põe "Editar com o IAMaker"):
// bs.hooks.filter('plugin:buttons', (itens, p) => [...itens, { label, icon, action }])
const pluginButtons = (p) => (BS.hooks.apply('plugin:buttons', [], p) || []).filter(b => b && b.label && b.action);
const TRASH_ICON = '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
// remove um plugin da pasta do usuário: a pasta vai para a Lixeira e, se marcado, os dados dele também.
// Os que vêm com o BlueScreen só desligam; uma cópia sua de um deles, ao ser removida, devolve a versão do app
function pluginRemove(p) {
  dialog('plDel', `<div class="dlg-hd"><span class="dlg-ic del">${TRASH_ICON}</span><div><h3>Remover ${esc(p.name)}?</h3><p>A pasta do plugin vai para a Lixeira do Windows: dá para restaurar de lá. Se for uma cópia sua de um plugin que vem com o BlueScreen, a versão original volta a valer.</p></div></div>
    <label class="pl-delopt"><input type="checkbox" id="plDelData"><span><b>Apagar também os dados do plugin</b><small>Configurações, tokens e arquivos que ele guardou (vão para a Lixeira junto).</small></span></label>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip danger" id="plDelOk">Remover</button></div>`, (el) => {
    const ok = el.querySelector('#plDelOk');
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        await api('plugins/uninstall', {}, { method: 'POST', body: JSON.stringify({ id: p.id, data: el.querySelector('#plDelData').checked }) });
        el.hidden = true; store.set('reopenTool', 'plugins'); toast(`${p.name} foi para a Lixeira. Recarregando…`, 'ok'); reloadSaved(300);
      } catch (er) { ok.disabled = false; toast(er.message); }
    };
  });
}
BS.pluginRemove = pluginRemove;
// para a lista de instalados da loja (plugstore.js): ligar/desligar, botões de outros plugins, menu e pastas
BS.pluginToggle = (p, on) => pluginsPost({ id: p.id, enabled: on === undefined ? !p.enabled : !!on });
BS.pluginsReload = () => pluginsPost({ reload: true });
BS.pluginButtons = (p) => pluginButtons(p);
BS.pluginMenu = (e, p) => pluginMenu(e, p);
BS.pluginsDir = () => reveal(BS.plugins.dirs[1] || BS.plugins.dirs[0]);
// recarrega a janela para aplicar um plugin: antes, grava as abas com alterações; se alguma não gravar (erro,
// conflito), não recarrega e avisa, em vez de jogar o texto fora
async function reloadSaved(ms) {
  for (const t of S.tabs.filter(savable)) await saveTab(t, 'all');
  const left = S.tabs.filter(losesWork);
  if (left.length) return toast(`Não recarreguei: ${left.map(t => t.path.split('/').pop()).join(', ')} não foi salvo. Salve e recarregue (F5) para aplicar o plugin.`, 'err');
  setTimeout(() => location.reload(), ms);
}
async function pluginsPost(body) {
  // a janela recarrega para aplicar o plugin; volta direto para a aba Plugins
  try { await api('plugins', {}, { method: 'POST', body: JSON.stringify(body) }); store.set('reopenTool', 'plugins'); toast('Recarregando…'); reloadSaved(150); }
  catch (e) { toast(e.message); }
}
