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
    ${dlgActions('plSetOk', 'Salvar')}`, (el) => {
    const form = el.querySelector('#plSetF'), cleared = new Set();
    onClick(el, '[data-clear]', (b) => { cleared.add(+b.dataset.clear); const inp = form.elements['f' + b.dataset.clear]; inp.placeholder = 'será apagado ao salvar'; inp.value = ''; b.remove(); });
    const go = async () => {
      const values = {};
      fields.forEach((f, i) => {
        const inp = form.elements['f' + i]; if (!inp) return;
        if (secret(f)) { if (inp.value) values[f.key] = inp.value; else if (cleared.has(i)) values[f.key] = null; return; }
        values[f.key] = f.type === 'bool' || f.type === 'boolean' ? inp.checked : f.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
      });
      try { const r = await apiPost('plugin/settings', { values }, { plugin: id }); el.hidden = true; toast('Configurações salvas', 'ok'); BS.hooks.run('plugin:settings:' + id, r.values); }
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
// ----- painéis do núcleo -----
BS.tools.register({ id: 'project', title: 'Projeto', icon: I.open, key: 'Alt+1', order: 10, render: renderProject });
// Alterações junta o que não foi commitado, o histórico e o comparar (vcs.js); a tela grande dele é a aba fixa de changes.js
BS.tools.register({ id: 'changes', title: 'Alterações', icon: I.changes, key: 'Alt+2', order: 20, render: () => renderChanges() });
BS.tools.register({ id: 'problems', title: 'Problemas', icon: I.problems, key: 'Alt+4', order: 80, bottom: true, render() {}, toggle(open) { $('#problems').hidden = open === true ? false : !$('#problems').hidden; } });
BS.tools.register({ id: 'plugins', title: 'Plugins', icon: I.plug, key: 'Alt+7', order: 1000, bottom: true, page: 'plugins' }); // só a loja (plugstore.js)

// menu do botão direito de um plugin instalado (lista de instalados da loja)
function pluginMenu(e, p) {
  showMenu(e, [{ label: p.enabled ? 'Desligar' : 'Ligar', action: () => pluginsPost({ id: p.id, enabled: !p.enabled }) }, '-', { label: 'Mostrar pasta', icon: I.explorer, action: () => reveal(p.path) },
      ...(p.settingsSchema?.length ? [{ label: 'Configurações…', icon: I.gear, action: () => pluginSettings(p.id) }] : []),
      ...(BS.vault && p.vaultKeys?.length ? [{ label: 'Cofre…', icon: VAULT_ICON, action: () => BS.vault.open({ plugin: p.id, key: p.vaultKeys[0].key }) }] : []),
      { label: 'Pasta de dados', icon: I.explorer, action: async () => { try { const i = await apiPost('plugin/info', {}, { plugin: p.id }); if (!i.exists) return toast(`${p.name} ainda não guardou nada`); reveal(i.dataDir); } catch (e) { toast(e.message); } } },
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
BS.plugIcon = plugIcon;
const VAULT_ICON = svg('<circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3 21 2M16 7l3 3M14 9l2 2"/>');
// apaga ~/.bluescreen-lychee/plugin-data/<id>: atributos, tokens, configurações e arquivos
function pluginWipe(p) {
  dialog('plWipe', `${dlgHead(I.x, `Apagar os dados de ${esc(p.name)}?`, 'Atributos, tokens, configurações e arquivos que o plugin guardou. O plugin continua instalado.', 'del')}
    ${dlgActions('plWipeOk', 'Apagar', 'danger')}`, (el) => {
    el.querySelector('#plWipeOk').onclick = async () => {
      try { await apiPost('plugin/info', { wipe: true }, { plugin: p.id }); el.hidden = true; toast('Dados apagados', 'ok'); BS.hooks.run('plugin:settings:' + p.id, {}); }
      catch (e) { toast(e.message); }
    };
  });
}
// botões extras no cartão de um plugin, vindos de outros plugins (o IAMaker põe "Editar com o IAMaker"):
// bs.hooks.filter('plugin:buttons', (itens, p) => [...itens, { label, icon, action }])
const pluginButtons = (p) => (BS.hooks.apply('plugin:buttons', [], p) || []).filter(b => b?.label && b.action);
const TRASH_ICON = I.trash;
// remove um plugin da pasta do usuário: a pasta vai para a Lixeira e, se marcado, os dados dele também.
// Os que vêm com o BlueScreen só desligam; uma cópia sua de um deles, ao ser removida, devolve a versão do app
function pluginRemove(p) {
  dialog('plDel', `${dlgHead(TRASH_ICON, `Remover ${esc(p.name)}?`, 'A pasta do plugin vai para a Lixeira do Windows: dá para restaurar de lá. Se for uma cópia sua de um plugin que vem com o BlueScreen, a versão original volta a valer.', 'del')}
    <label class="pl-delopt"><input type="checkbox" id="plDelData"><span><b>Apagar também os dados do plugin</b><small>Configurações, tokens e arquivos que ele guardou (vão para a Lixeira junto).</small></span></label>
    ${dlgActions('plDelOk', 'Remover', 'danger')}`, (el) => {
    const ok = el.querySelector('#plDelOk');
    ok.onclick = async () => {
      ok.disabled = true;
      try {
        await apiPost('plugins/uninstall', { id: p.id, data: el.querySelector('#plDelData').checked });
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
  if (left.length) return toast(`Não recarreguei: ${left.map(t => fileName(t.path)).join(', ')} não foi salvo. Salve e recarregue (F5) para aplicar o plugin.`, 'err');
  setTimeout(() => location.reload(), ms);
}
async function pluginsPost(body) {
  // a janela recarrega para aplicar o plugin; volta direto para a aba Plugins
  try { await apiPost('plugins', body); store.set('reopenTool', 'plugins'); toast('Recarregando…'); reloadSaved(150); }
  catch (e) { toast(e.message); }
}
