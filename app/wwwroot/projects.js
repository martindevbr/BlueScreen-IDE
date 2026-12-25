'use strict';
// ===== Projetos: listar, abrir, criar, fechar, trocar e atualizar. =====
// opening: o projeto que vai abrir em seguida pede o próprio resumo
async function loadProjects(waitSummaries = true, opening = null) {
  try { const r = await api('projects', { root: S.root }); S.root = r.root; S.projects = r.projects; store.set('root', S.root); }
  catch (e) { toast(e.message); S.projects = []; }
  // projetos abertos antes de outras pastas (Abrir… / Novo projeto) continuam nos recentes
  const info = store.get('recentInfo', {});
  S.outside = new Map(store.get('recents', []).filter(p => info[p] && !S.projects.some(x => x.path === p)).map(p => [p, { path: p, name: info[p].name, vcs: info[p].vcs || null, outside: true }]));
  renderTool();
  // resumo em paralelo (limite 4)
  const queue = [...S.projects, ...S.outside.values()].filter(p => p.vcs && p.path !== opening);
  renderHome();
  const worker = async () => { while (queue.length) { const p = queue.shift(); try { p.summary = await api('summary', { project: p.path }); } catch { p.summary = null; } if (S.tool === 'project') renderProjectRows(); renderHome(); } };
  const all = Promise.all([worker(), worker(), worker(), worker()]);
  if (waitSummaries) await all;
}
// Abrir um projeto: mostra a árvore e o resumo. Nada de diff ou commit aberto sozinho;
// isso só acontece quando o usuário pede (Alterações, Histórico ou menu de contexto).
async function selectProject(p, waitVcs = true) {
  if (S.project && S.project.path === p) { if (S.showProjects) { S.showProjects = false; renderTool(); } return; }
  welcomeMode(false); store.set('bare', false);
  S.project = S.projects.find(x => x.path === p) || S.outside.get(p) || { path: p, name: p.split(/[\\/]/).pop(), vcs: (await api('summary', { project: p }).catch(() => ({}))).vcs || null };
  store.set('project', p);
  S.rev = null; S.logN = 0; S.chgFilter = ''; S.chgPick = false; S.tree = {}; S.walk = {}; S.treeSel = null; S.showProjects = false;
  S.changeMode = 'working'; store.set('changeMode', 'working'); S.changes = []; S.workFiles = []; S.lastFiles = []; S.log = []; S.summary = null;
  const rec = store.get('recents', []).filter(x => x !== p); rec.unshift(p); store.set('recents', rec.slice(0, 12));
  rememberProject(S.project);
  $('#projName').textContent = S.project.name;
  if (BS.trust) await BS.trust.check(p); // antes de qualquer coisa que rode algo da pasta
  // abas de outro projeto saem (as não salvas ficam, para não perder trabalho)
  S.tabs.filter(t => t.project !== p && !t.dirty && !t.page).forEach(closeTab); // telas de plugin (bs.pages) não são do projeto
  if (S.tool === 'changes' || S.tool === 'history') S.tool = 'project';
  btnState(); renderTool(); renderDashboard();
  SE.index = null; SE.indexFor = null; seIndex(); // índice da busca primeiro: é leve e o Shift Shift depende dele
  BS.hooks.run('project:select', S.project); // plugins (e o Build) zeram o estado e carregam em paralelo com o Git/SVN
  const vcs = refreshProject(); if (waitVcs) await vcs;
}

// ===== Abrir, criar e fechar projetos (como o File › New / Open / Close Project do IntelliJ) =====
// Um projeto é qualquer pasta: a da lista de projetos ou uma aberta de outro lugar (fica nos recentes).
function rememberProject(p) {
  const rec = store.get('recents', []); const info = store.get('recentInfo', {});
  info[p.path] = { name: p.name, vcs: p.vcs || null };
  for (const k of Object.keys(info)) if (!rec.includes(k)) delete info[k];
  store.set('recentInfo', info);
  if (!S.projects.some(x => x.path === p.path)) S.outside.set(p.path, { ...p, outside: true });
}
function forgetProject(path) {
  store.set('recents', store.get('recents', []).filter(x => x !== path));
  const info = store.get('recentInfo', {}); delete info[path]; store.set('recentInfo', info);
  S.outside.delete(path); renderHome();
}
// recentes primeiro (de qualquer pasta), depois os da pasta de projetos
function recentProjects() { return store.get('recents', []).map(p => S.projects.find(x => x.path === p) || S.outside.get(p)).filter(Boolean); }
const parentName = (p) => p.replace(/[\\/]+$/, '').split(/[\\/]/).slice(-2, -1)[0] || '';
const parentDir = (p) => p.replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, '');
// abre qualquer pasta como projeto (confere se ela existe)
async function openProject(path, waitVcs = true) {
  if (!path) return;
  let info; try { info = await api('project/info', { path }); } catch (e) { return toast(e.message); }
  if (!info.exists) { forgetProject(path); if (store.get('project', null) === path) store.set('project', null); return toast('A pasta não existe mais: ' + path); }
  if (!S.projects.some(x => x.path === info.path) && !S.outside.has(info.path)) S.outside.set(info.path, { path: info.path, name: info.name, vcs: info.vcs, outside: true });
  await selectProject(info.path, waitVcs);
}
async function openProjectDialog() {
  closeMenu();
  const start = S.project ? parentDir(S.project.path) : S.root;
  if (!S.remote) {
    // seletor de pasta do Windows (abre no PC, não pela rede)
    try { const r = await api('project/pick', { start, title: 'Abrir projeto' }, { method: 'POST' }); if (r.path) await openProject(r.path); return; }
    catch (e) { toast(e.message); }
  }
  dialog('openProj', `<div class="dlg-hd"><span class="dlg-ic">${I.open}</span><div><h3>Abrir projeto</h3><p>Qualquer pasta vira projeto e fica nos recentes.</p></div></div>
    <label class="fld">Pasta<input id="opPath" spellcheck="false" autocomplete="off" value="${esc(start || '')}"></label>
    <div class="err" id="opErr"></div>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" id="opOk">Abrir</button></div>`, (el) => {
    const go = async () => { const v = $('#opPath').value.trim(); if (!v) return; el.hidden = true; await openProject(v); };
    $('#opOk').onclick = go; $('#opPath').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    const i = $('#opPath'); i.focus(); i.select();
  });
}
function newProjectDialog() {
  closeMenu();
  if (S.remote) return toast('Novo projeto só pelo PC');
  // projetos novos vão para a pasta Projects da raiz (criada se faltar); o local guardado que era a própria raiz também
  const root = (S.root || '').replace(/[\\/]+$/, '');
  const def = root ? root + (root.includes('/') && !root.includes('\\') ? '/' : '\\') + 'Projects' : '';
  const saved = (store.get('newProjLoc', null) || '').replace(/[\\/]+$/, '');
  const loc = saved && saved.toLowerCase() !== root.toLowerCase() ? saved : def;
  dialog('newProj', `<div class="dlg-hd"><span class="dlg-ic">${I.newp}</span><div><h3>Novo projeto</h3><p>Cria a pasta e, se quiser, o repositório Git e o README.</p></div></div>
    <label class="fld">Nome<input id="npName" spellcheck="false" autocomplete="off" placeholder="meu-projeto"></label>
    <label class="fld">Local<span class="line"><input id="npLoc" spellcheck="false" autocomplete="off" value="${esc(loc)}"><button class="chip" id="npPick" type="button">Procurar…</button></span></label>
    <p class="where" id="npWhere"></p>
    <label class="chk"><input type="checkbox" id="npGit" ${store.get('newProjGit', true) ? 'checked' : ''}>Criar repositório Git</label>
    <label class="chk"><input type="checkbox" id="npReadme" ${store.get('newProjReadme', true) ? 'checked' : ''}>Criar README.md</label>
    <div class="err" id="npErr"></div>
    <div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" id="npOk">Criar</button></div>`, (el) => {
    const where = () => { const n = $('#npName').value.trim(), l = $('#npLoc').value.trim().replace(/[\\/]+$/, ''); const full = n && l ? l + (l.includes('/') && !l.includes('\\') ? '/' : '\\') + n : ''; $('#npWhere').textContent = full.length > 66 ? '…' + full.slice(-65) : full; $('#npWhere').title = full; };
    $('#npName').oninput = where; $('#npLoc').oninput = where; where();
    $('#npPick').onclick = async () => { try { const r = await api('project/pick', { start: $('#npLoc').value.trim(), title: 'Local do novo projeto' }, { method: 'POST' }); if (r.path) { $('#npLoc').value = r.path; where(); } } catch (e) { $('#npErr').textContent = e.message; } };
    const go = async () => {
      const body = { name: $('#npName').value.trim(), parent: $('#npLoc').value.trim(), git: $('#npGit').checked, readme: $('#npReadme').checked };
      if (!body.name) { $('#npErr').textContent = 'Dê um nome ao projeto'; $('#npName').focus(); return; }
      $('#npOk').disabled = true; $('#npErr').textContent = '';
      try {
        const r = await api('project/new', {}, { method: 'POST', body: JSON.stringify(body) });
        store.set('newProjLoc', body.parent); store.set('newProjGit', body.git); store.set('newProjReadme', body.readme);
        el.hidden = true;
        if (r.warning) toast(r.warning);
        await loadProjects(); await openProject(r.path);
      } catch (e) { $('#npErr').textContent = e.message; $('#npOk').disabled = false; }
    };
    $('#npOk').onclick = go;
    el.querySelectorAll('input:not([type=checkbox])').forEach(i => i.onkeydown = (e) => { if (e.key === 'Enter') go(); });
    $('#npName').focus();
  });
}
function closeProject() {
  if (!S.project) return;
  S.tabs.filter(t => !t.dirty).forEach(closeTab); // não salvas ficam abertas, para não perder trabalho
  S.project = null; store.set('project', null);
  S.summary = null; S.changes = []; S.workFiles = []; S.lastFiles = []; S.log = []; S.logN = 0; S.tree = {}; S.walk = {}; S.showProjects = false;
  if (S.tool === 'changes' || S.tool === 'history') S.tool = 'project';
  $('#projName').textContent = 'Nenhum projeto'; $('#projBranch').innerHTML = ''; $('#stVcs').textContent = '';
  const b = $('#badge-changes'); if (b) b.hidden = true;
  SE.index = null; SE.indexFor = null;
  BS.hooks.run('project:select', null);
  store.set('bare', false);
  btnState(); renderTool(); renderDashboard(); welcomeMode(true);
}

// menu do projeto no topo (como o seletor de projeto da barra do IntelliJ)
function projectSwitcher() {
  const r = $('#btnLogo').getBoundingClientRect();
  const rec = recentProjects().filter(p => !S.project || p.path !== S.project.path).slice(0, 10);
  showMenu({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 }, [
    ...(S.remote ? [] : [{ label: 'Novo projeto…', icon: I.newp, action: () => newProjectDialog() }]),
    { label: 'Abrir…', icon: I.open, action: () => openProjectDialog() },
    { label: 'Trocar projeto…', icon: TI.module, k: 'Alt+P', action: () => quickProject() },
    ...(rec.length ? ['-', ...rec.map(p => ({ label: p.name, k: parentName(p.path), icon: TI.module, action: () => openProject(p.path) }))] : []),
    '-',
    { label: 'Lista de projetos', icon: TI.list, action: () => { S.showProjects = true; openTool('project'); } },
    ...(S.project ? [{ label: 'Fechar projeto', icon: I.x, action: () => closeProject() }] : []),
  ], 'Projetos');
}

function projectMenu(e, p) {
  const go = async (fn) => { await selectProject(p.path); fn && fn(); };
  showMenu(e, BS.hooks.apply('menu:project', [
    { label: 'Abrir', icon: I.open, action: () => selectProject(p.path) },
    ...(p.vcs ? [
      '-',
      { label: 'Ver alterações locais', icon: I.local, action: () => go(() => openTool('changes')) },
      { label: 'Ver último commit', icon: I.commit, action: () => go(async () => { S.changeMode = 'last'; S.rev = null; store.set('changeMode', 'last'); await refreshProject(); openTool('changes'); }) },
      { label: 'Histórico', icon: I.hist, action: () => go(() => showHistory()) },
      { label: 'Lint das alterações', icon: I.lint, action: () => go(() => lintAll()) },
    ] : []),
    '-',
    { label: 'Lint do projeto inteiro', icon: I.lint, action: () => go(() => lintProject()) },
    { label: 'Mostrar no Explorer', icon: I.explorer, action: () => reveal(p.path) },
    { label: 'Copiar caminho', icon: I.copy, action: () => copyText(p.path) },
    { label: 'Atualizar', icon: I.refresh, k: 'F5', action: () => refreshAll() },
    ...(store.get('recents', []).includes(p.path) && !(S.project && S.project.path === p.path) ? [{ label: 'Remover dos recentes', icon: I.x, action: () => forgetProject(p.path) }] : []),
  ], p), p.path);
}

// ===== Seletor rápido de projeto (Alt+P) =====
function quickProject() {
  let pal = $('#ppal');
  if (!pal) { pal = document.createElement('div'); pal.id = 'ppal'; pal.className = 'pop'; pal.style.cssText = 'top:60px;left:50%;transform:translateX(-50%);width:520px;padding:8px'; pal.innerHTML = '<input id="ppalIn" placeholder="Projeto…" style="width:100%" autocomplete="off"><div id="ppalList" style="max-height:360px;overflow:auto;margin-top:6px"></div>'; document.body.appendChild(pal); }
  pal.hidden = false; const inp = $('#ppalIn'); inp.value = ''; inp.focus();
  const rec = store.get('recents', []);
  const ordered = [...recentProjects(), ...S.projects.filter(p => !rec.includes(p.path))];
  const known = (p) => S.projects.find(x => x.path === p) || S.outside.get(p);
  const render = () => { const v = inp.value.toLowerCase(); const hits = ordered.filter(p => p.name.toLowerCase().includes(v));
    $('#ppalList').innerHTML = hits.map(p => `<div class="row" data-p="${esc(p.path)}" title="${esc(p.path)}">${I.open}<span class="name">${esc(p.name)}</span><span class="meta">${p.outside ? `<span>${esc(parentName(p.path))}</span>` : ''}${p.summary && p.summary.dirty ? `<span class="dot"></span>${p.summary.dirty}` : ''}${p.summary && p.summary.last ? `<span>${esc(p.summary.last.when)}</span>` : ''}${p.vcs ? `<span class="pill ${p.vcs}">${p.vcs}</span>` : ''}</span></div>`).join('')
      + `<div class="row act" data-a="open">${I.open}<span class="name">Abrir outra pasta…</span></div>` + (S.remote ? '' : `<div class="row act" data-a="new">${I.newp}<span class="name">Novo projeto…</span></div>`);
    $('#ppalList').querySelectorAll('.row[data-p]').forEach(r => { r.onclick = () => { pal.hidden = true; openProject(r.dataset.p); }; r.oncontextmenu = (e) => { pal.hidden = true; projectMenu(e, known(r.dataset.p)); }; });
    $('#ppalList').querySelectorAll('.row[data-a]').forEach(r => r.onclick = () => { pal.hidden = true; r.dataset.a === 'new' ? newProjectDialog() : openProjectDialog(); }); };
  inp.oninput = render; render();
  inp.onkeydown = (e) => { if (e.key === 'Escape') pal.hidden = true; if (e.key === 'Enter') $('#ppalList .row')?.click(); };
}
async function refreshProject() {
  if (!S.project) return;
  const proj = S.project; // trocou de projeto enquanto esperava: a resposta é do anterior e vai fora
  const vcs = S.project.vcs, none = { files: [] };
  const chg = (mode, rev, base) => vcs ? api('changes', { project: S.project.path, mode, rev, base }).catch(() => none) : none;
  const cur = chg(S.changeMode, S.rev, S.changeMode === 'range' ? S.base : null);
  const [sum, ch, lg, work, last] = await Promise.all([
    api('summary', { project: S.project.path }).catch(() => null),
    cur,
    vcs ? api('log', { project: S.project.path, n: S.logN || 30 }).catch(() => []) : [],
    S.changeMode === 'working' ? cur : chg('working'),
    S.changeMode === 'last' && !S.rev ? cur : chg('last'),
  ]);
  if (S.project !== proj) return;
  // o Git/SVN pode ter sido criado (git init, checkout) ou apagado depois que a pasta entrou nos recentes: o resumo
  // de agora manda. Mudou: guarda e busca de novo as alterações e o histórico com o tipo certo
  if (sum && (sum.vcs || null) !== (S.project.vcs || null)) {
    S.project.vcs = sum.vcs || null;
    if (S.project.outside) rememberProject(S.project);
    return refreshProject();
  }
  S.summary = sum; S.project.summary = sum; S.changes = ch.files; S.log = lg;
  S.workFiles = work.files; S.lastFiles = last.files;
  const br = $('#projBranch');
  br.innerHTML = sum && sum.vcs ? `<span class="pill ${sum.vcs}">${sum.vcs}</span>${sum.branch ? esc(sum.branch) : ''}` : '<span class="pill">sem Git/SVN</span>';
  $('#stVcs').textContent = sum && sum.last ? `${sum.last.hash} · ${sum.last.author} · ${sum.last.when}` : '';
  const dirty = sum ? sum.dirty : 0; const b = $('#badge-changes'); if (b) { b.hidden = !dirty; b.textContent = dirty; }
  renderTool(); renderDashboard();
  BS.hooks.run('project:refresh', S.project);
}
