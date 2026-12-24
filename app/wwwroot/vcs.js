'use strict';
// ===== Git e SVN na interface: o painel Alterações (Local, Histórico e Comparar) e "quem mudou esta linha" =====
// O painel tem três modos (S.changeMode):
// - working (Local): o que ainda não foi commitado (diff editável);
// - last (Histórico): os commits por dia, com busca por mensagem, autor ou hash; o commit escolhido (S.rev; vazio = o
//   mais recente) abre ali mesmo os arquivos dele, revisados arquivo a arquivo (Alt+← / Alt+→) com os vistos marcados,
//   e Alt+PageUp/PageDown anda de commit em commit. "Arquivo" mostra só os commits que mexeram no arquivo aberto.
//   Botão direito num commit: comparar com o local ou marcar como base e comparar com outro;
// - range (Comparar): duas versões quaisquer, S.base × S.rev (commit, branch, tag, revisão; sem S.rev, o disco, e aí o
//   lado direito do diff é editável).
// Numa pasta que não é um repositório mas tem repositórios dentro (Git ou SVN), o painel lista as alterações locais
// de cada um, com botão direito nos repositórios e nos arquivos. A tela grande do painel (changes.js, aba fixa) junta
// tudo numa linha do tempo, com o quadro dos repositórios.
// Rapidez: trocar de commit busca só a lista de arquivos dele (não o status, o resumo e o log de novo). Um commit não
// muda, então a lista e os diffs ficam guardados aqui e no núcleo (app/lychee/vcs); os commits vizinhos, o commit sob o mouse
// e os primeiros diffs do commit aberto são pré-carregados em segundo plano: abrir é na hora.
// Investigar: Alt+Shift+B (ou o fim da linha do cursor, no Git) diz quem deixou a linha como está e leva ao diff dela
// naquele commit; "Comparar com…" (arquivo e aba) compara dois arquivos, ou um arquivo com a área de transferência,
// com o lado direito editável.
const VC = { files: new Map(), diffs: new Map(), hist: { q: '', file: null, log: [], n: 0, fold: false, at: null }, mark: null, base: null, blame: { on: store.get('blameInline', true), col: null, t: 0, cache: new Map() } };
const VC_MAX_FILES = 300, VC_MAX_DIFFS = 150;

// ----- cache: só o que não muda (commit pelo hash do Git ou revisão do SVN) -----
const vcFixed = (r) => !!r && (/^[0-9a-f]{40}([0-9a-f]{24})?$/i.test(r) || /^\d{1,11}$/.test(r));
// "o último commit" (rev vazio) é o topo do histórico carregado
const vcRev = (q) => q.mode === 'last' ? (q.rev || (S.log[0] && S.log[0].id) || null) : q.rev;
function vcKey(q) {
  if (!S.project) return null;
  if (q.mode === 'last') { const r = vcRev(q); return vcFixed(r) ? `${S.project.path}|${r}` : null; }
  if (q.mode === 'range') return vcFixed(q.base) && vcFixed(q.rev) ? `${S.project.path}|${q.base}..${q.rev}` : null;
  return null;
}
const vcPut = (map, max, k, v) => { map.delete(k); map.set(k, v); while (map.size > max) map.delete(map.keys().next().value); };
const vcQ = () => ({ mode: S.changeMode, rev: S.rev, base: S.changeMode === 'range' ? S.base : null });
async function vcFiles(q, quiet) {
  const k = vcKey(q); if (k && VC.files.has(k)) return VC.files.get(k);
  const r = await api('changes', { project: S.project.path, mode: q.mode, rev: q.rev, base: q.base }, quiet ? { quiet: true } : {});
  if (k) vcPut(VC.files, VC_MAX_FILES, k, r.files);
  return r.files;
}
async function vcDiff(path, q = vcQ(), quiet) {
  const k = vcKey(q), dk = k && k + '|' + path;
  if (dk && VC.diffs.has(dk)) return VC.diffs.get(dk);
  const d = await api('diff', { project: S.project.path, file: path, mode: q.mode, rev: q.rev, base: q.base }, quiet ? { quiet: true } : {});
  if (dk) vcPut(VC.diffs, VC_MAX_DIFFS, dk, d);
  return d;
}
// em segundo plano, sem a barra de "carregando": os commits ao lado e os primeiros arquivos deste
function vcPrefetch() {
  if (!S.project || !S.project.vcs || S.changeMode === 'working') return;
  const proj = S.project.path, q = vcQ();
  setTimeout(async () => {
    if (!S.project || S.project.path !== proj) return;
    try {
      const list = chgList(), cur = tabInList() ? list.findIndex(c => c.path === S.active.path) : -1;
      for (const f of list.slice(cur + 1, cur + 3)) await vcDiff(f.path, q, true);
      if (q.mode === 'last') { const ix = commitIx(); for (const i of [ix + 1, ix - 1]) { const c = S.log[i]; if (c) await vcFiles({ mode: 'last', rev: i === 0 ? null : c.id }, true); } }
    } catch { /* pré-carregar é bônus */ }
  }, 150);
}

// ----- Alterações: navegar commit a commit e revisar arquivo a arquivo -----
// O commit mostrado é S.log[i] (S.rev vazio = o último). Commits grandes: os arquivos vão de um em um (Alt+← / Alt+→),
// cada diff aberto fica marcado como visto, as pastas recolhem e um filtro corta a lista. Vale para Git e SVN.
const commitIx = () => S.rev ? S.log.findIndex(l => l.id === S.rev) : 0;
// commit aberto que não está no histórico carregado (veio do "quem mudou esta linha"): S.revInfo
const curCommit = () => { const ix = commitIx(); return (ix >= 0 ? S.log[ix] : null) || S.revInfo || (!S.rev && S.summary && S.summary.last) || null; };
async function moreLog(n = 50) {
  const more = await api('log', { project: S.project.path, n: S.log.length + n }).catch(() => null);
  if (!more || more.length <= S.log.length) return false;
  S.log = more; S.logN = more.length; return true;
}
// só a lista de arquivos do modo atual: trocar de commit não refaz status, resumo e histórico
async function loadChanges() {
  if (!S.project || !S.project.vcs) return;
  const proj = S.project.path, q = vcQ();
  let files; try { files = await vcFiles(q); } catch (e) { toast(e.message); files = []; }
  if (!S.project || S.project.path !== proj) return;
  S.changes = files;
  if (q.mode === 'last' && !q.rev) S.lastFiles = files;
  renderTool(); vcPrefetch();
}
function setMode(mode, rev = null, base) {
  S.changeMode = mode; store.set('changeMode', mode); S.rev = rev; S.chgPick = false;
  if (base !== undefined) S.base = base;
  if (mode !== 'last') S.revInfo = null;
}
async function goCommit(ix) {
  if (!S.project || !S.project.vcs) return;
  if (ix < 0) return toast('Este já é o commit mais recente');
  if (ix >= S.log.length && !(await moreLog())) return toast('Não há commits mais antigos');
  const c = S.log[ix]; if (!c) return;
  const reviewing = S.active && S.active.preview && S.active.mode === 'diff';
  // os diffs de commit são só leitura: as abas de prévia do commit anterior saem para não acumular
  S.tabs.filter(t => t.preview && t.mode === 'diff' && t.changeMode === 'last' && !t.dirty).forEach(closeTab);
  setMode('last', ix === 0 ? null : c.id); S.revInfo = null; VC.hist.fold = false;
  await loadChanges();
  if (S.tool !== 'changes' || $('#app').classList.contains('no-tool')) openTool('changes');
  if (reviewing) stepFile(1); // estava revisando: já abre o primeiro arquivo do commit novo
}
// um commit qualquer (do histórico de um arquivo, do blame), e opcionalmente um arquivo dele na linha
async function openAtCommit(c, path, line) {
  if (!S.project || !S.project.vcs || !c) return;
  const ix = S.log.findIndex(l => l.id === c.id);
  S.tabs.filter(t => t.preview && t.mode === 'diff' && t.changeMode === 'last' && !t.dirty).forEach(closeTab);
  setMode('last', ix === 0 ? null : c.id); S.revInfo = ix < 0 ? c : null; VC.hist.fold = false;
  await loadChanges();
  if (path) await openFile(path, 'diff', line, true);
}
// Comparar: base × target (sem target, a cópia local)
async function compare(base, target = null, path) {
  if (!S.project || !S.project.vcs) return;
  if (!base) return toast('Escolha a versão base');
  setMode('range', target || null, base);
  await loadChanges();
  if (S.tool !== 'changes' || $('#app').classList.contains('no-tool')) openTool('changes');
  if (path) await openFile(path, 'diff', undefined, true);
}
// arquivos na mesma ordem da lista (pasta, depois nome), já com o filtro
function chgGroups() {
  const f = (S.chgFilter || '').toLowerCase(); const g = {};
  S.changes.filter(c => !f || c.path.toLowerCase().includes(f)).forEach(c => { const i = c.path.lastIndexOf('/'); const d = i < 0 ? '' : c.path.slice(0, i); (g[d] = g[d] || []).push(c); });
  return Object.keys(g).sort().map(d => [d, g[d]]);
}
const chgList = () => chgGroups().flatMap(([, l]) => l);
// a aba ativa é um diff da lista que está na tela (mesmo modo, mesmo commit e, no Comparar, mesma base)?
const tabInList = (t = S.active) => !!t && t.mode === 'diff' && !t.owner && !t.virtual && t.changeMode === S.changeMode && (t.rev || null) === (S.rev || null) && (S.changeMode !== 'range' || t.cmpBase === S.base);
// vistos por commit (guarda os 60 mais recentes)
const SEEN = store.get('chgSeen', {});
const seenKey = (rev = S.rev) => S.project.path + '|' + (rev || S.log[0]?.id || 'HEAD');
const seenOf = (rev) => new Set(SEEN[seenKey(rev)] || []);
function markSeen(path, rev, on = true) {
  const k = seenKey(rev); const s = new Set(SEEN[k] || []); if (on === s.has(path)) return;
  on ? s.add(path) : s.delete(path); delete SEEN[k]; if (s.size) SEEN[k] = [...s];
  const ks = Object.keys(SEEN); ks.slice(0, Math.max(0, ks.length - 60)).forEach(x => delete SEEN[x]);
  store.set('chgSeen', SEEN);
}
// abre o arquivo seguinte/anterior; a aba de prévia de antes é trocada (não empilha 200 abas num commit grande)
async function stepFile(dir, unseen) {
  if (!S.project || !S.project.vcs) return;
  const list = chgList(); if (!list.length) return toast('Nenhum arquivo nesta lista');
  const prev = S.active; const cur = tabInList(prev) ? list.findIndex(c => c.path === prev.path) : -1;
  let next;
  if (unseen) { const seen = seenOf(); next = list.slice(cur + 1).concat(list.slice(0, cur + 1)).find(c => !seen.has(c.path)); if (!next) return toast('Todos os arquivos já foram vistos'); }
  else if (cur < 0) next = dir > 0 ? list[0] : list[list.length - 1];
  else next = list[cur + dir];
  if (!next) return toast(dir > 0 ? (S.changeMode === 'last' ? 'Último arquivo do commit. Alt+PageDown: commit anterior' : 'Último arquivo') : 'Primeiro arquivo');
  await openFile(next.path, 'diff', undefined, true);
  if (prev && prev !== S.active && prev.preview && prev.mode === 'diff' && !prev.dirty && S.tabs.includes(prev)) closeTab(prev);
  $('#toolBody .row.chg.sel')?.scrollIntoView({ block: 'nearest' });
  vcPrefetch();
}

const chev = (d) => `<svg class="i" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
// rótulo curto de uma versão: o hash e o assunto se for um commit do histórico carregado
const refInfo = (r) => r ? S.log.find(l => l.id === r || l.hash === r) : null;
const refShort = (r) => { const c = refInfo(r); return c ? c.hash : (r || ''); };
const refLong = (r) => { const c = refInfo(r); return c ? `${c.hash} · ${c.subject}` : (r || 'Local (disco)'); };
// o que foi digitado: hash curto de um commit da lista vira o id completo (o cache só guarda versões fixas)
const refResolve = (v) => { v = (v || '').trim(); const c = v && S.log.find(l => l.hash === v || l.id === v || l.hash === 'r' + v); return c ? c.id : v.replace(/^r(\d+)$/, '$1'); };

// ----- o painel Alterações: Local | Histórico | Comparar (o antigo painel Histórico mora aqui) -----
// Local: o que ainda não foi commitado. Histórico: os commits por dia, com busca; o commit escolhido abre ali mesmo
// os arquivos dele (com filtro, vistos e pastas), e Alt+PageUp/PageDown anda de commit em commit. Comparar: duas
// versões quaisquer. Numa pasta que não é um repositório mas tem repositórios dentro, o painel lista as alterações
// locais de cada um (renderRepos); a tela grande (changes.js) junta o histórico de todos.
const avatar = (name) => `<span class="av" style="background:${welColor(name || '?')}" title="${esc(name || '')}">${esc(welInitials(name || '?'))}</span>`;
// proporção de linhas somadas e removidas em cinco blocos
const statBar = (x) => { const a = (x && x.add) || 0, d = (x && x.del) || 0, t = a + d; if (!t) return ''; const g = !d ? 5 : !a ? 0 : Math.max(1, Math.min(4, Math.round(a * 5 / t))); return `<span class="sbar" aria-hidden="true">${'<i class="a"></i>'.repeat(g)}${'<i class="d"></i>'.repeat(5 - g)}</span>`; };
const chgRow = (x, o = {}) => `<div class="row chg ${o.sel ? 'sel' : ''} ${o.unsaved ? 'unsaved' : ''} ${o.seen ? 'seen' : ''} ${o.pick === false ? 'out' : ''}" data-p="${esc(x.path)}" title="${esc(x.path)}">${o.pick === undefined ? '' : `<input type="checkbox" class="pick" ${o.pick ? 'checked' : ''} title="Entra no commit" aria-label="${esc(x.path)} entra no commit">`}<span class="st ${esc(x.code)}">${esc(x.code)}</span><span class="name c-${esc(x.code.replace('?', '\\?'))}">${esc(x.path.split('/').pop())}</span>${o.dir ? `<span class="dir">${esc(x.path.includes('/') ? x.path.slice(0, x.path.lastIndexOf('/')) : '')}</span>` : ''}<span class="meta">${statHtml(x)}${statBar(x)}${o.check ? `<span class="ck" title="${o.seen ? 'Visto (clique para desmarcar)' : 'Marcar como visto'}">${I.lint}</span>` : ''}</span></div>`;
// a lista de arquivos do modo atual (S.changes): ferramentas (filtro, vistos, anterior/próximo, pastas) e as linhas
function chgListHtml() {
  const isLast = S.changeMode === 'last';
  const groups = chgGroups(), shown = groups.reduce((n, [, l]) => n + l.length, 0);
  const seen = isLast ? seenOf() : new Set(), nSeen = isLast ? S.changes.filter(x => seen.has(x.path)).length : 0;
  const fold = S.chgFold || (S.chgFold = new Set()), dirty = unsavedPaths(), inList = tabInList(), pick = canCommit();
  const rows = groups.map(([d, list]) => {
    const closed = fold.has(d) && !S.chgFilter;
    return `${d ? `<div class="section dir ${closed ? 'closed' : ''}" data-d="${esc(d)}" title="${esc(d)}">${chev(closed ? 'M9 6l6 6-6 6' : 'M6 9l6 6 6-6')}<span class="dn">${esc(d)}</span><span class="meta">${list.length}</span></div>` : ''}${closed ? '' : list.map(x => chgRow(x, { sel: inList && S.active.path === x.path, unsaved: dirty.has(x.path), seen: seen.has(x.path), check: isLast, pick: pick ? !VC.commit.off.has(x.path) : undefined })).join('')}`;
  }).join('');
  const many = S.changes.length > 12;
  const tools = S.changes.length ? `<div class="ctools">
      ${many || S.chgFilter ? `<input id="chgFilter" placeholder="Filtrar arquivos…" value="${esc(S.chgFilter || '')}" spellcheck="false">` : '<span style="flex:1"></span>'}
      ${isLast ? `<span class="prog" title="Arquivos vistos neste commit"><i style="width:${Math.round(nSeen * 100 / S.changes.length)}%"></i></span><span class="pn" title="Arquivos vistos neste commit">${nSeen}/${S.changes.length}</span>` : ''}
      <button class="icon-btn" id="chgPrev" title="Arquivo anterior (Alt+←)">${chev('M15 6l-6 6 6 6')}</button>
      <button class="icon-btn" id="chgNext" title="${isLast ? 'Próximo arquivo não visto' : 'Próximo arquivo'} (Alt+→)">${chev('M9 6l6 6-6 6')}</button>
      ${groups.length > 1 ? `<button class="icon-btn" id="chgFold" title="${fold.size ? 'Expandir pastas' : 'Recolher pastas'}">${fold.size ? chev('M7 9l5-5 5 5M7 15l5 5 5-5') : TI.collapse}</button>` : ''}
    </div>` : '';
  const tot = S.changes.reduce((a, x) => ({ add: a.add + (x.add || 0), del: a.del + (x.del || 0) }), { add: 0, del: 0 });
  return { tools, rows, tot, shown, groups, fold };
}
function chgBind(body, L) {
  const isLast = S.changeMode === 'last';
  const fi = $('#chgFilter');
  if (fi) {
    fi.onclick = (e) => e.stopPropagation();
    fi.oninput = () => { const pos = fi.selectionStart; S.chgFilter = fi.value; renderChanges(); const n = $('#chgFilter'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
    fi.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); stepFile(1); } if (e.key === 'Escape' && fi.value) { e.stopPropagation(); S.chgFilter = ''; renderChanges(); } };
  }
  if ($('#chgPrev')) { $('#chgPrev').onclick = (e) => { e.stopPropagation(); stepFile(-1); }; $('#chgNext').onclick = (e) => { e.stopPropagation(); stepFile(1, isLast); }; }
  if ($('#chgFold')) $('#chgFold').onclick = (e) => { e.stopPropagation(); if (L.fold.size) L.fold.clear(); else L.groups.forEach(([d]) => d && L.fold.add(d)); renderChanges(); };
  body.querySelectorAll('.section.dir[data-d]').forEach(el => el.onclick = (e) => { e.stopPropagation(); const d = el.dataset.d; L.fold.has(d) ? L.fold.delete(d) : L.fold.add(d); renderChanges(); });
  body.querySelectorAll('.row.chg').forEach(r => {
    r.onclick = (e) => { e.stopPropagation(); if (e.target.closest('.ck')) { markSeen(r.dataset.p, S.rev, !r.classList.contains('seen')); renderChanges(); return; } openFile(r.dataset.p, 'diff', undefined, true); };
    r.oncontextmenu = (e) => { e.stopPropagation(); fileMenu(e, r.dataset.p, false); };
  });
}
// abre o painel no Histórico (o Alt+3 de sempre)
async function showHistory() {
  if (!S.project) return;
  if (S.project.vcs && S.changeMode !== 'last') { setMode('last'); await loadChanges(); }
  openTool('changes');
}
function renderChanges() {
  const body = $('#toolBody');
  if (!S.project) { body.innerHTML = '<div class="empty">Escolha um projeto.</div>'; return; }
  if (!S.project.vcs) return renderRepos(body);
  const mode = S.changeMode, isLast = mode === 'last', isCmp = mode === 'range';
  $('#toolActions').innerHTML = `<div class="seg tight"><button data-m="working" class="${mode === 'working' ? 'on' : ''}" title="O que ainda não foi commitado">Local</button><button data-m="last" class="${isLast ? 'on' : ''}" title="Os commits, com os arquivos de cada um (Alt+3)">Histórico</button><button data-m="range" class="${isCmp ? 'on' : ''}" title="Comparar duas versões quaisquer (ou uma versão com o disco)">Comparar</button></div>`;
  $('#toolActions').querySelectorAll('button[data-m]').forEach(b => b.onclick = async () => {
    const m = b.dataset.m; if (m === mode) return;
    if (m === 'range') setMode('range', null, S.base || VC.base || (curCommit() && curCommit().id) || (S.log[0] && S.log[0].id) || 'HEAD');
    else setMode(m);
    await loadChanges();
  });
  if (isLast) return renderHist(body);
  // Comparar: base ⇄ alvo, digitando um hash/branch/tag/revisão ou escolhendo da lista
  const head = !isCmp ? '' : `<div class="cmpbar">
      <label title="${esc(refLong(S.base))}"><span>de</span><input id="cmpBase" list="cmpRefs" value="${esc(refShort(S.base))}" placeholder="commit, branch, tag" spellcheck="false"></label>
      <button class="icon-btn" id="cmpSwap" title="Inverter os lados" ${S.rev ? '' : 'disabled'}>⇄</button>
      <label title="${esc(refLong(S.rev))}"><span>para</span><input id="cmpTarget" list="cmpRefs" value="${esc(refShort(S.rev))}" placeholder="Local (disco)" spellcheck="false"></label>
      <datalist id="cmpRefs">${S.log.slice(0, 300).map(l => `<option value="${esc(l.hash)}">${esc(l.subject)} · ${esc(l.author)}, ${esc(l.when)}</option>`).join('')}<option value="HEAD">último commit</option></datalist>
    </div><div class="cmpsub">${esc(refLong(S.base))} <b>→</b> ${esc(refLong(S.rev))}</div>`;
  const L = chgListHtml(), pick = canCommit();
  if (pick && S.project.vcs === 'git' && !(VC.commit.br && VC.commit.brFor === S.project.path && Date.now() - VC.commit.brAt < 15000)) loadBranches().then((b) => { if (b && canCommit() && S.tool === 'changes') renderChanges(); });
  if (pick) { const live = new Set(S.changes.map(c => c.path)); for (const p of [...VC.commit.off]) if (!live.has(p)) VC.commit.off.delete(p); }
  // a mensagem em digitação não perde o foco nem o cursor quando a lista é redesenhada
  const ta = $('#cbMsg'), keep = ta && document.activeElement === ta ? [ta.selectionStart, ta.selectionEnd, ta.scrollTop] : null;
  body.innerHTML = head + `<div class="section">${pick && S.changes.length ? '<input type="checkbox" class="pick" id="cbAll" title="Marcar ou desmarcar todos" aria-label="Marcar ou desmarcar todos">' : ''}${isCmp ? 'Diferenças' : 'Não commitado'} <span class="meta">${statHtml(L.tot)} ${S.chgFilter ? L.shown + ' de ' : ''}${S.changes.length}</span></div>` + L.tools
    + (L.rows || `<div class="empty">${S.chgFilter ? 'Nenhum arquivo com esse nome.' : isCmp ? 'As duas versões são iguais (ou a versão não existe).' : 'Nada por aqui. Tudo limpo.'}</div>`) + (pick ? commitBoxHtml() : '');
  if (pick) { commitBind(body); if (keep && $('#cbMsg')) { const n = $('#cbMsg'); n.focus(); n.setSelectionRange(keep[0], keep[1]); n.scrollTop = keep[2]; } }
  if (isCmp) {
    const apply = () => compare(refResolve($('#cmpBase').value) || 'HEAD', refResolve($('#cmpTarget').value) || null);
    for (const id of ['#cmpBase', '#cmpTarget']) { const el = $(id); el.onchange = apply; el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } }; el.onfocus = () => el.select(); }
    $('#cmpSwap').onclick = () => S.rev && compare(S.rev, S.base);
  }
  chgBind(body, L);
}

// ----- commit (Git e SVN) e branches (Git), no modo Local do painel -----
// Cada arquivo tem uma caixa: só os marcados entram no commit. A mensagem fica guardada enquanto você navega; Ctrl+Enter
// commita. No Git, a linha de cima mostra a branch (clique: trocar ou criar), o que falta trazer e enviar, e os botões
// de pull e push; o botão ao lado do Commit faz "commit e enviar". No SVN, o commit já vai para o servidor.
VC.commit = { msg: '', off: new Set(), amend: false, busy: '', br: null, brFor: '', brAt: 0 };
const BR_ICO = '<svg class="i" viewBox="0 0 24 24"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-6 3-6 7"/></svg>';
const PULL_ICO = '<svg class="i" viewBox="0 0 24 24"><path d="M12 4v13M6 12l6 6 6-6"/></svg>', PUSH_ICO = '<svg class="i" viewBox="0 0 24 24"><path d="M12 20V7M6 12l6-6 6 6"/></svg>';
const canCommit = () => !!(S.project && S.project.vcs) && !S.remote && S.changeMode === 'working';
const vcPost = (route, body) => api(route, { project: S.project.path }, { method: 'POST', body: JSON.stringify(body || {}) });
const commitFiles = () => S.changes.filter(c => !VC.commit.off.has(c.path));
async function loadBranches(force) {
  if (!S.project || S.project.vcs !== 'git') return null;
  const C = VC.commit, proj = S.project.path;
  if (!force && C.br && C.brFor === proj && Date.now() - C.brAt < 15000) return C.br;
  try { const b = await api('vcs/branches', { project: proj }, { quiet: true }); if (S.project && S.project.path === proj) { C.br = b; C.brFor = proj; C.brAt = Date.now(); } } catch { /* fica com o que tinha */ }
  return C.br;
}
function commitBoxHtml() {
  if (!canCommit()) return '';
  const C = VC.commit, git = S.project.vcs === 'git', n = commitFiles().length, cur = git && C.br && C.brFor === S.project.path ? C.br : null;
  const me = cur && cur.local.find(b => b.current), name = cur ? (cur.current || cur.detached) : (S.project.branch || '');
  const sync = me && me.upstream ? `${me.behind ? `<span class="dn" title="${me.behind} commit(s) do remoto que você ainda não tem">↓${me.behind}</span>` : ''}${me.ahead ? `<span class="up" title="${me.ahead} commit(s) seus que ainda não foram enviados">↑${me.ahead}</span>` : ''}` : me ? '<span class="new" title="Esta branch ainda não existe no remoto: Enviar cria ela lá">só aqui</span>' : '';
  const busy = C.busy;
  return `<div class="cbox${busy ? ' busy' : ''}" id="cbox">
    ${git ? `<div class="cb-br"><button type="button" class="chip cb-branch" id="cbBranch" title="Trocar de branch ou criar uma">${BR_ICO}<b>${esc(name || 'sem branch')}</b>${chev('M6 9l6 6 6-6')}</button><span class="cb-sync">${sync}</span><span class="spacer"></span>
      <button type="button" class="icon-btn" id="cbPull" title="Trazer do remoto (pull)" ${busy ? 'disabled' : ''}>${busy === 'pull' ? '<span class="spin"></span>' : PULL_ICO}</button><button type="button" class="icon-btn" id="cbPush" title="Enviar para o remoto (push)" ${busy ? 'disabled' : ''}>${busy === 'push' ? '<span class="spin"></span>' : PUSH_ICO}</button></div>` : ''}
    <textarea id="cbMsg" rows="3" spellcheck="true" placeholder="${C.amend ? 'Mensagem nova (vazia: mantém a do último commit)' : 'Mensagem do commit'}" aria-label="Mensagem do commit">${esc(C.msg)}</textarea>
    <div class="cb-act">${git ? `<label class="cb-amend" title="Junta estes arquivos ao último commit em vez de criar outro. Não use em commit que já foi enviado."><input type="checkbox" id="cbAmend" ${C.amend ? 'checked' : ''}>Emendar o último</label>` : `<span class="cb-note" title="No SVN, o commit já envia para o servidor">envia para o servidor</span>`}<span class="spacer"></span>
      <div class="split cb-go"><button type="button" class="chip primary" id="cbGo" ${busy ? 'disabled' : ''} title="Commit dos arquivos marcados (Ctrl+Enter)">${busy === 'commit' ? '<span class="spin"></span>' : ''}Commit${n && n !== S.changes.length ? ` (${n})` : ''}</button>${git ? `<button type="button" class="chip primary caret" id="cbMore" ${busy ? 'disabled' : ''} title="Commit e enviar" aria-haspopup="menu">${chev('M6 9l6 6 6-6')}</button>` : ''}</div></div>
  </div>`;
}
function commitBind(body) {
  const box = $('#cbox'); if (!box) return;
  const C = VC.commit, ta = $('#cbMsg');
  ta.oninput = () => { C.msg = ta.value; };
  ta.onclick = (e) => e.stopPropagation();
  ta.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doCommit(e.shiftKey); } };
  box.onclick = (e) => e.stopPropagation();
  $('#cbGo').onclick = () => doCommit(false);
  if ($('#cbMore')) $('#cbMore').onclick = (e) => { const r = $('#cbMore').getBoundingClientRect(); showMenu({ clientX: r.left, clientY: r.top - 78, preventDefault() {}, stopPropagation() {} }, [{ label: 'Commit e enviar (push)', icon: PUSH_ICO, k: 'Ctrl+Shift+Enter', action: () => doCommit(true) }, { label: 'Só o commit', icon: I.commit, k: 'Ctrl+Enter', action: () => doCommit(false) }]); };
  if ($('#cbAmend')) $('#cbAmend').onchange = () => { C.amend = $('#cbAmend').checked; if (C.amend && !C.msg && S.log[0]) C.msg = S.log[0].subject; renderChanges(); };
  if ($('#cbBranch')) { $('#cbBranch').onclick = () => branchDialog(); $('#cbPull').onclick = () => vcSync('pull'); $('#cbPush').onclick = () => vcSync('push'); }
  body.querySelectorAll('.row.chg .pick').forEach(c => { c.onclick = (e) => e.stopPropagation(); c.onchange = () => { const p = c.closest('.row').dataset.p; c.checked ? C.off.delete(p) : C.off.add(p); renderChanges(); }; });
  const all = $('#cbAll'); if (all) { const n = commitFiles().length; all.checked = n === S.changes.length; all.indeterminate = n > 0 && n < S.changes.length; all.onclick = (e) => e.stopPropagation(); all.onchange = () => { if (all.checked) C.off.clear(); else S.changes.forEach(c => C.off.add(c.path)); renderChanges(); }; }
}
async function vcAfter() { VC.commit.brAt = 0; await Promise.all([refreshProject(), loadBranches(true)]); await loadChanges(); }
async function doCommit(push) {
  const C = VC.commit; if (C.busy || !canCommit()) return;
  const files = commitFiles(), msg = C.msg.trim();
  if (!files.length && !C.amend) return toast('Marque pelo menos um arquivo para o commit');
  if (!msg && !C.amend) { toast('Escreva a mensagem do commit'); return $('#cbMsg')?.focus(); }
  C.busy = 'commit'; renderChanges();
  try {
    // o que está aberto e ainda não foi gravado entra no commit como está na tela
    const set = new Set(files.map(f => f.path));
    for (const t of S.tabs.filter(t => t.dirty && t.project === S.project.path && set.has(t.path) && savable(t))) await saveTab(t, true);
    const r = await vcPost('vcs/commit', { files: files.map(f => ({ path: f.path, code: f.code })), message: msg, amend: C.amend, all: !C.amend && files.length === S.changes.length });
    C.msg = ''; C.amend = false; C.off.clear();
    toast(`Commit ${r.hash || ''} feito: ${r.subject || msg}`.replace('  ', ' '), 'ok');
    if (push && S.project.vcs === 'git') { C.busy = 'push'; renderChanges(); const p = await vcPost('vcs/sync', { action: 'push' }); toast(p.upToDate ? 'O remoto já estava em dia' : 'Enviado para o remoto', 'ok'); }
  } catch (e) { toast(e.message, 'err'); }
  C.busy = ''; await vcAfter();
}
async function vcSync(action) {
  const C = VC.commit; if (C.busy) return;
  C.busy = action; renderChanges();
  try { const r = await vcPost('vcs/sync', { action }); toast(action === 'push' ? (r.upToDate ? 'Nada para enviar: o remoto já está em dia' : 'Enviado para o remoto') : (r.upToDate ? 'Nada novo no remoto' : 'Trazido do remoto'), 'ok'); }
  catch (e) { toast(e.message, 'err'); }
  C.busy = ''; await vcAfter();
}
// trocar de branch ou criar: uma lista com busca; digitar um nome que não existe oferece criar a partir da atual
async function branchDialog() {
  if (!S.project || S.project.vcs !== 'git') return toast('Branches só existem em projetos Git');
  const info = await loadBranches(true); if (!info) return toast('Não deu para ler as branches', 'err');
  const when = (ts) => ts ? ago(ts * 1000) : '';
  dialog('brDlg', `<div class="dlg-hd"><span class="dlg-ic">${BR_ICO}</span><div><h3>Branches</h3><p>${info.current ? `Você está em <b>${esc(info.current)}</b>.` : `Você está fora de uma branch (em ${esc(info.detached)}).`} As alterações locais vão junto na troca.</p></div></div>
    <input id="brQ" placeholder="Buscar, ou digitar o nome de uma branch nova" spellcheck="false" autocomplete="off" aria-label="Buscar ou criar branch">
    <div class="br-list" id="brList" role="listbox"></div><p class="err" id="brErr"></p>
    <div class="actions"><button class="chip" id="brFetch" title="Busca no remoto as branches que os outros criaram">${I.refresh}Atualizar do remoto</button><span class="spacer"></span><button class="chip" data-close>Fechar</button></div>`, (box) => {
    const q = box.querySelector('#brQ'), list = box.querySelector('#brList'), err = box.querySelector('#brErr');
    let data = info, busy = false;
    const go = async (name, create) => {
      if (busy) return; busy = true; err.textContent = ''; list.classList.add('busy');
      try { const r = await vcPost('vcs/checkout', { name, create }); box.hidden = true; toast(create ? `Branch ${r.branch} criada` : `Agora em ${r.branch}`, 'ok'); await vcAfter(); }
      catch (e) { err.textContent = e.message; }
      busy = false; list.classList.remove('busy');
    };
    const paint = () => {
      const raw = q.value.trim(), want = raw.replace(/\s+/g, '-'), w = raw.toLowerCase();
      const hit = (b) => !w || b.name.toLowerCase().includes(w);
      const locals = data.local.filter(hit), names = new Set(data.local.map(b => b.name));
      const remotes = data.remote.filter(b => hit(b) && !names.has(b.name.slice(b.name.indexOf('/') + 1)));
      const exists = data.local.some(b => b.name === want) || data.remote.some(b => b.name === want);
      const row = (b, remote) => `<div class="br-row${b.current ? ' cur' : ''}" role="option" tabindex="0" data-n="${esc(b.name)}" title="${esc(b.subject || '')}">${remote ? '<span class="br-tag">remota</span>' : b.current ? `<span class="br-ok">${chev('M5 12.5l4.5 4.5L19 7.5')}</span>` : '<span class="br-ok"></span>'}<b>${esc(b.name)}</b>${!remote && (b.ahead || b.behind) ? `<span class="br-ab">${b.behind ? '↓' + b.behind : ''}${b.ahead ? ' ↑' + b.ahead : ''}</span>` : ''}${!remote && !b.upstream ? '<span class="br-tag dim">só aqui</span>' : ''}<small>${esc(when(b.ts))}</small></div>`;
      list.innerHTML = (want && !exists ? `<div class="br-row new" role="option" tabindex="0" data-new="${esc(want)}">${chev('M12 5v14M5 12h14')}<b>Criar a branch ${esc(want)}</b><small>a partir de ${esc(data.current || data.detached)}</small></div>` : '')
        + (locals.length ? `<h5>Locais</h5>${locals.map(b => row(b)).join('')}` : '') + (remotes.length ? `<h5>No remoto</h5>${remotes.slice(0, 200).map(b => row(b, true)).join('')}` : '')
        || '<p class="br-none">Nenhuma branch com esse nome.</p>';
      list.querySelectorAll('.br-row').forEach(r => { const act = () => r.dataset.new ? go(r.dataset.new, true) : r.classList.contains('cur') ? (box.hidden = true) : go(r.dataset.n, false); r.onclick = act; r.onkeydown = (e) => { if (e.key === 'Enter') act(); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); (e.key === 'ArrowDown' ? r.nextElementSibling?.closest('.br-row') || [...list.querySelectorAll('.br-row')].find(x => x.compareDocumentPosition(r) & 2) : [...list.querySelectorAll('.br-row')].reverse().find(x => x.compareDocumentPosition(r) & 4) || q)?.focus(); } }; });
    };
    q.oninput = paint;
    q.onkeydown = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('.br-row')?.focus(); } if (e.key === 'Enter') { e.preventDefault(); const rows = list.querySelectorAll('.br-row'); if (rows.length === 1 || rows[0]?.dataset.new) rows[0].click(); } };
    box.querySelector('#brFetch').onclick = async (ev) => { const b = ev.currentTarget; b.disabled = true; err.textContent = ''; try { await vcPost('vcs/sync', { action: 'fetch' }); data = await loadBranches(true) || data; paint(); toast('Branches do remoto atualizadas', 'ok'); } catch (e) { err.textContent = e.message; } b.disabled = false; };
    paint(); q.focus();
  });
}

// ----- Histórico (modo "last" do painel) -----
const DAY = 86400000;
function dayLabel(ts) {
  if (!ts) return '';
  const d = new Date(ts * 1000), t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.floor((t - new Date(d).setHours(0, 0, 0, 0)) / DAY);
  if (diff <= 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  if (diff < 7) return d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace(/^./, (x) => x.toUpperCase());
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
}
const histLog = () => VC.hist.file ? VC.hist.log : S.log;
const histMore = () => VC.hist.file ? VC.hist.log.length >= VC.hist.n : S.log.length >= (S.logN || 30);
const histMatch = (q) => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return (c) => w.every(x => (c.subject + ' ' + c.author + ' ' + c.hash + ' ' + (c.id || '')).toLowerCase().includes(x)); };
async function histLoadFile(path, n = 100) {
  VC.hist.file = path; VC.hist.n = n;
  try { VC.hist.log = await api('log', { project: S.project.path, n, file: path }); } catch (e) { toast(e.message); VC.hist.log = []; }
}
async function histMoreLoad(n) {
  if (VC.hist.file) { const before = VC.hist.log.length; await histLoadFile(VC.hist.file, VC.hist.n + n); return VC.hist.log.length > before; }
  return moreLog(n);
}
// Histórico do arquivo aberto (ou de path): só os commits que mexeram nele
async function fileHistory(path) {
  if (!S.project || !S.project.vcs) return toast('Abra um projeto com Git ou SVN');
  const t = S.active, p = path || (t && !t.virtual && !t.page && t.project === S.project.path && t.path);
  if (!p) return toast('Abra um arquivo para ver o histórico dele');
  await histLoadFile(p);
  if (S.changeMode !== 'last') { setMode('last'); await loadChanges(); }
  if (S.tool !== 'changes' || $('#app').classList.contains('no-tool')) openTool('changes'); else renderTool();
}
function renderHist(body) {
  const H = VC.hist, f = H.file;
  const all = histLog(), cur = curCommit(), curId = cur && cur.id;
  let list = H.q ? all.filter(histMatch(H.q)) : all.slice();
  // o commit aberto não está na lista carregada (veio do "quem mudou esta linha"): entra no topo
  if (cur && curId && !H.q && !all.some(c => c.id === curId)) list.unshift(cur);
  const L = chgListHtml();
  let day = null, html = '';
  for (const c of list) {
    const dl = dayLabel(c.ts); if (dl && dl !== day) { day = dl; html += `<div class="section hday">${esc(dl)}</div>`; }
    const sel = !!curId && c.id === curId, open = sel && !H.fold, base = VC.base === c.id;
    html += `<div class="commit hc ${sel ? 'sel' : ''} ${open ? 'open' : ''} ${base ? 'base' : ''}" data-id="${esc(c.id)}">
      <div class="ch">${avatar(c.author)}<div class="ct">
        <div class="subj" title="${esc(c.subject)}">${esc(c.subject)}</div>
        <div class="m"><code>${esc(c.hash)}</code><span>${esc(c.author)}</span><span>${esc(c.when)}</span>${base ? '<span class="tag">base</span>' : ''}${f && c.path && c.path !== f ? `<span class="ren" title="Nome do arquivo neste commit">${esc(c.path.split('/').pop())}</span>` : ''}</div>
      </div><span class="hact"><button data-a="local" title="Comparar este commit com o local (o que mudou desde ele)">⇄ local</button>${VC.base && !base ? '<button data-a="cmp" title="Comparar a base marcada com este commit">⇄ base</button>' : `<button data-a="base" title="${base ? 'Desmarcar a base' : 'Marcar como base para comparar com outro commit'}">${base ? '× base' : '◎ base'}</button>`}</span>${chev(open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6')}</div>
      ${open ? `<div class="hfiles">${L.tools}${L.rows || `<div class="empty">${S.chgFilter ? 'Nenhum arquivo com esse nome.' : 'Sem arquivos nesta pasta.'}</div>`}</div>` : ''}
    </div>`;
  }
  const fname = f ? f.split('/').pop() : '';
  const tools = `<div class="ctools hq"><input id="histQ" placeholder="${f ? 'Buscar nos commits de ' + esc(fname) : 'Buscar por mensagem, autor ou hash'}…" value="${esc(H.q)}" spellcheck="false"><button class="chip hfile ${f ? 'on' : ''}" id="histFile" title="${f ? 'Voltar a todos os commits do projeto' : 'Só os commits que mexeram no arquivo aberto'}">${f ? esc(fname) + ' ×' : 'Arquivo'}</button></div>`;
  const moreBtn = histMore() ? `<div class="row more" id="histMore"><span class="name">${H.q ? 'Buscar em mais commits (+500)' : 'Carregar mais antigos…'}</span></div>` : '';
  body.innerHTML = tools + (html || `<div class="empty">${H.q ? 'Nenhum commit com isso.' : 'Sem commits.'}</div>`) + moreBtn;
  const q = $('#histQ');
  q.oninput = () => { const pos = q.selectionStart; H.q = q.value; renderChanges(); const n = $('#histQ'); n.focus(); n.setSelectionRange(pos, pos); };
  q.onkeydown = (e) => { if (e.key === 'Escape' && q.value) { e.stopPropagation(); H.q = ''; renderChanges(); } if (e.key === 'Enter') { const first = body.querySelector('.commit.hc:not(.sel) .ch') || body.querySelector('.commit.hc .ch'); if (first) first.click(); } };
  $('#histFile').onclick = async () => { if (f) { H.file = null; renderChanges(); } else await fileHistory(); };
  const hm = $('#histMore'); if (hm) hm.onclick = async () => { if (await histMoreLoad(H.q ? 500 : 50)) renderChanges(); else { toast('Não há commits mais antigos'); hm.remove(); } };
  const byId = (id) => list.find(c => c.id === id);
  body.querySelectorAll('.commit.hc').forEach(el => {
    const c = byId(el.dataset.id), head = el.querySelector('.ch'), sel = el.classList.contains('sel');
    head.onclick = (e) => {
      const a = e.target.closest('[data-a]');
      if (a) { e.stopPropagation(); return histAct(a.dataset.a, c); }
      if (sel) { H.fold = !H.fold; return renderChanges(); }
      H.fold = false;
      // arquivo: abre direto o diff dele naquele commit (com o nome que ele tinha); projeto: o commit abre os arquivos
      if (f) return openAtCommit(c, c.path || f);
      const ix = S.log.findIndex(l => l.id === c.id);
      return ix >= 0 ? goCommit(ix) : openAtCommit(c);
    };
    head.oncontextmenu = (e) => commitMenu(e, c);
    // o mouse parou no commit: a lista de arquivos dele já vem (abrir fica instantâneo)
    if (!sel) { let t = 0; head.onmouseenter = () => { t = setTimeout(() => { const ix = S.log.findIndex(l => l.id === c.id); vcFiles({ mode: 'last', rev: ix === 0 ? null : c.id }, true).catch(() => {}); }, 140); }; head.onmouseleave = () => clearTimeout(t); }
  });
  chgBind(body, L);
  // trocou de commit: ele vem para a vista (sem puxar a lista a cada tecla da busca)
  if (H.at !== curId) { H.at = curId; body.querySelector('.commit.hc.sel')?.scrollIntoView({ block: 'nearest' }); }
}

// ----- pasta com vários repositórios: as alterações locais de cada um -----
const VREPO = { for: null, repos: null, open: null, files: new Map(), loading: false, at: 0, remote: null };
const IR = {
  down: '<svg class="i" viewBox="0 0 24 24"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8.5a4 4 0 0 1-.5 9.5"/><path d="M12 11v9M8.5 16.5 12 20l3.5-3.5"/></svg>',
};
// nome comprido: corta no meio e o fim sempre aparece (bspn-bff-estr…ural-suporte), que é onde os nomes costumam diferir
function midName(s) {
  s = String(s || ''); if (s.length <= 18) return `<span class="midn"><span class="h">${esc(s)}</span></span>`;
  const k = Math.min(12, Math.floor(s.length / 2));
  return `<span class="midn"><span class="h">${esc(s.slice(0, -k))}</span><span class="t">${esc(s.slice(-k))}</span></span>`;
}
// a pasta de cima de cada repositório ("1-leem-client-secret"): vira o cabeçalho do grupo
const repoGroup = (r) => { const rel = String(r.rel || '').replace(/\\/g, '/'); const i = rel.lastIndexOf('/'); return i > 0 ? rel.slice(0, i) : ''; };
function repoGroups(repos) { const m = new Map(); for (const r of repos) { const g = repoGroup(r); if (!m.has(g)) m.set(g, []); m.get(g).push(r); } return [...m.entries()]; }
// à frente / atrás da remota (pelo último fetch)
function syncHtml(r, long) {
  if (!r.upstream) return '';
  const t = `${r.upstream}${r.fetched ? ' · consultado ' + (ago(r.fetched * 1000) === 'agora' ? 'agora' : 'há ' + ago(r.fetched * 1000)) : ' · nunca consultado'}`;
  if (!r.ahead && !r.behind) return `<span class="sync ok" title="${esc('Em dia com ' + t)}">${long ? 'em dia' : '✓'}</span>`;
  return `<span class="sync" title="${esc(`${r.ahead ? r.ahead + ' para enviar' : ''}${r.ahead && r.behind ? ', ' : ''}${r.behind ? r.behind + ' para baixar' : ''} (${t})`)}">${r.ahead ? `<b class="up">↑${r.ahead}</b>` : ''}${r.behind ? `<b class="dn">↓${r.behind}</b>` : ''}</span>`;
}
// consulta o remoto de verdade (fetch no Git; no SVN, o servidor) e atualiza o resumo do repositório
async function remoteCheck(r) {
  try { Object.assign(r, { ahead: 0, behind: 0, remote_last: null }, await api('vcs/remote', { project: r.path }, { method: 'POST', quiet: true })); r.remoteErr = null; }
  catch (e) { r.remoteErr = e.message || 'não respondeu'; }
  return r;
}
async function remoteAll(repos, step) {
  if (VREPO.remote) return VREPO.remote;
  // só quem tem para onde olhar: Git com remota acompanhada, ou SVN (o servidor)
  let done = 0, i = 0; const list = repos.filter(r => r.upstream || r.vcs === 'svn');
  if (!list.length) { toast('Nenhum repositório com remota (origin) acompanhada'); return []; }
  VREPO.remote = (async () => {
    step && step(0, list.length);
    await Promise.all(Array.from({ length: Math.min(4, list.length) }, async () => { while (i < list.length) { await remoteCheck(list[i++]); step && step(++done, list.length); } }));
    VREPO.remote = null;
    const bad = list.filter(r => r.remoteErr);
    if (bad.length) toast(`${bad.length === list.length ? 'Nenhum' : bad.length} repositório${bad.length === 1 ? '' : 's'} não respondeu: ${bad.slice(0, 3).map(r => r.name + ' (' + r.remoteErr + ')').join('; ')}`);
    BS.hooks.run('vcs:repos', VREPO.repos || list);
    if (S.tool === 'changes' && S.project && !S.project.vcs) renderTool();
    return list;
  })();
  return VREPO.remote;
}
async function reposLoad(force) {
  if (!S.project) return [];
  const p = S.project.path;
  if (!force && VREPO.for === p && VREPO.repos) return VREPO.repos;
  // já está lendo esta pasta (outro pedido chegou antes): espera a mesma leitura em vez de responder vazio
  if (VREPO.loading === p && VREPO.pending) return VREPO.pending;
  VREPO.loading = p;
  const job = VREPO.pending = reposRead(p);
  try { return await job; } finally { if (VREPO.pending === job) VREPO.pending = null; }
}
async function reposRead(p) {
  let repos = [];
  try { repos = (await api('repos', { project: p, depth: 3 }, { quiet: true })).repos || []; } catch { /* sem resposta: lista vazia */ }
  if (!S.project || S.project.path !== p) { VREPO.loading = false; return repos; }
  if (VREPO.for !== p) { VREPO.open = null; VREPO.files.clear(); }
  VREPO.for = p; VREPO.repos = repos; VREPO.loading = false; VREPO.at = Date.now();
  if (!VREPO.open) VREPO.open = new Set(repos.filter(r => r.dirty).slice(0, 8).map(r => r.path)); // os com alteração já abertos
  for (const k of [...VREPO.files.keys()]) VREPO.files.delete(k); // o resumo é novo: as listas são lidas de novo
  if (!S.project.vcs) { const n = repos.reduce((a, r) => a + r.dirty, 0), b = $('#badge-changes'); if (b) { b.hidden = !n; b.textContent = n; } }
  BS.hooks.run('vcs:repos', repos);
  if (S.tool === 'changes' && !S.project.vcs) renderTool();
  return repos;
}
async function repoFiles(r) {
  if (VREPO.files.has(r.path)) return VREPO.files.get(r.path);
  let files = []; try { files = (await api('changes', { project: r.path, mode: 'working' }, { quiet: true })).files || []; } catch { /* repositório que não respondeu */ }
  VREPO.files.set(r.path, files); return files;
}
// diff de um arquivo de outro repositório (não o projeto aberto): aba só de leitura, uma por vez
async function repoDiff(repo, path, q = { mode: 'working' }, line) {
  ensureEditors();
  const key = 'repo:' + repo.path + '|' + path + '::' + q.mode + ':' + (q.rev || '') + (q.base ? '<' + q.base : '');
  let tab = S.tabs.find(t => t.key === key);
  if (!tab) {
    let d; try { d = await api('diff', { project: repo.path, file: path, mode: q.mode, rev: q.rev, base: q.base }); } catch (e) { return toast(e.message); }
    const lang = langOf(path);
    // dentro do projeto aberto, a aba leva o caminho a partir dele (a trilha e a árvore acham o arquivo)
    tab = { key, path: repoRel(repo, path) || path, title: `${repo.name}/${path}${q.rev ? ' @ ' + String(q.rev).slice(0, 8) : ''}`, mode: 'diff', virtual: true, repo: repo.path, project: repo.path, lang, changeMode: q.mode, rev: q.rev || null, editable: false, preview: true };
    tab.original = monaco.editor.createModel(d.original, lang); tab.model = monaco.editor.createModel(d.modified, lang);
    tab.saved = tab.model.getValue(); tab.model._tab = tab;
    S.tabs.filter(t => t.repo && t.preview && t !== S.active).forEach(closeTab);
    const old = S.active && S.active.repo && S.active.preview ? S.active : null;
    S.tabs.push(tab); BS.hooks.run('tab:open', tab);
    activate(tab); if (old) closeTab(old);
  } else activate(tab);
  if (line) revealAt(diffEditor.getModifiedEditor(), line);
}
const repoAbs = (r, file) => r.path + (file ? '\\' + file.replace(/\//g, '\\') : '');
// o arquivo está dentro do projeto aberto? então dá para abrir no editor (e editar)
const repoRel = (r, file) => { const root = S.project && S.project.path.replace(/[\\/]+$/, '').toLowerCase(), p = r.path.toLowerCase(); if (!root || !(p === root || p.startsWith(root + '\\') || p.startsWith(root + '/'))) return null; const rel = r.path.slice(root.length).replace(/^[\\/]+/, '').replace(/\\/g, '/'); return (rel ? rel + '/' : '') + file; };
function repoMenu(e, r) {
  showMenu(e, BS.hooks.apply('menu:repo', [
    { label: 'Abrir como projeto', icon: I.open, action: () => openProject(r.path) },
    { label: r.vcs === 'svn' ? 'Consultar o servidor' : 'Consultar o remoto (fetch)', icon: IR.down, action: async () => { await remoteCheck(r); if (r.remoteErr) toast(r.name + ': ' + r.remoteErr); BS.hooks.run('vcs:repos', VREPO.repos || [r]); if (S.tool === 'changes' && S.project && !S.project.vcs) renderTool(); } },
    { label: 'Ver na linha do tempo', icon: I.hist, action: () => { BS.pages.open('changes'); BS.hooks.run('vcs:focus', r); } },
    '-',
    ...(BS.terminal ? [{ label: 'Terminal aqui', icon: I.ext, action: () => BS.terminal.open(r.path) }] : []),
    { label: 'Mostrar no Explorer', icon: I.explorer, action: () => reveal(r.path) },
    { label: 'Copiar caminho', icon: I.copy, action: () => copyText(r.path) },
    ...(r.branch ? [{ label: 'Copiar branch', icon: I.copy, action: () => copyText(r.branch) }] : []),
  ], r), `${r.name} · ${r.vcs}${r.branch ? ' · ' + r.branch : ''}`);
}
function repoFileMenu(e, r, file, q) {
  const rel = repoRel(r, file);
  showMenu(e, [
    { label: 'Ver diferenças', icon: I.diff, action: () => repoDiff(r, file, q) },
    ...(rel ? [{ label: 'Abrir no editor', icon: I.edit, action: () => openFile(rel, 'editor') }] : []),
    ...(q && q.mode !== 'working' ? [{ label: 'O que mudou desde este commit', icon: I.diff, action: () => repoDiff(r, file, { mode: 'range', base: q.rev }) }] : []),
    '-',
    { label: 'Mostrar no Explorer', icon: I.explorer, action: () => reveal(repoAbs(r, file)) },
    { label: 'Copiar caminho', icon: I.copy, action: () => copyText(repoAbs(r, file)) },
    { label: 'Abrir o repositório como projeto', icon: I.open, action: () => openProject(r.path) },
  ], `${r.name}/${file}`);
}
function renderRepos(body) {
  $('#toolActions').innerHTML = `<button class="icon-btn${VREPO.remote ? ' busy' : ''}" id="mrRemote" title="Consultar o remoto de todos (fetch): o que falta enviar e baixar">${VREPO.remote ? '<span class="spin"></span>' : IR.down}</button><button class="icon-btn" id="mrRefresh" title="Ler os repositórios de novo">${I.refresh}</button>`;
  $('#mrRefresh').onclick = () => { body.innerHTML = '<div class="empty"><span class="spin"></span></div>'; reposLoad(true); };
  $('#mrRemote').onclick = () => { if (VREPO.repos && !VREPO.remote) { remoteAll(VREPO.repos); renderRepos(body); } };
  if (VREPO.for !== S.project.path || !VREPO.repos) { body.innerHTML = '<div class="empty"><span class="spin"></span></div>'; reposLoad(); return; }
  const repos = VREPO.repos;
  if (!repos.length) { body.innerHTML = '<div class="empty">Esta pasta não tem Git nem SVN, nem repositórios dentro dela.</div>'; return; }
  const dirty = repos.filter(r => r.dirty), clean = repos.length - dirty.length;
  $('#toolSub').textContent = `${repos.length} repositório${repos.length === 1 ? '' : 's'}`;
  // cada repositório em duas linhas: o nome (cortado no meio) e, embaixo, branch, à frente/atrás e o último commit
  const sec = (r) => {
    const open = VREPO.open.has(r.path), files = VREPO.files.get(r.path), l = r.last;
    return `<div class="section dir repo ${open ? '' : 'closed'}" data-r="${esc(r.path)}" title="${esc(r.path + (l ? `\nÚltimo commit: ${l.hash} ${l.subject} (${l.author}, ${l.when})` : ''))}">${chev(open ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6')}
      <div class="rp"><div class="rp1">${midName(r.name)}<span class="pill ${r.vcs}">${r.vcs}</span><span class="meta">${r.dirty ? `<b class="n" title="${r.dirty} alteraç${r.dirty === 1 ? 'ão local' : 'ões locais'}">${r.dirty}</b>` : '<span class="okc">limpo</span>'}</span></div>
      <div class="rp2">${r.branch ? `<span class="br">${esc(r.branch)}</span>` : ''}${syncHtml(r)}${l ? `<span class="lc"><code>${esc(l.hash)}</code>${esc(l.subject)}</span><time>${esc(l.when)}</time>` : '<span class="lc">sem commits</span>'}</div></div></div>`
      + (open ? `<div class="mr-files" data-rf="${esc(r.path)}">${files ? (files.map(x => chgRow(x, { dir: true })).join('') || '<div class="empty">Nada alterado.</div>') : '<div class="empty"><span class="spin"></span></div>'}</div>` : '');
  };
  const order = (list) => [...list.filter(r => r.dirty), ...list.filter(r => !r.dirty)];
  const groups = repoGroups(repos);
  body.innerHTML = `<div class="section">Alterações locais <span class="meta">${dirty.length} com alteração${clean ? ` · ${clean} limpo${clean === 1 ? '' : 's'}` : ''}</span></div>`
    + (groups.length > 1 || groups[0][0] ? groups.map(([g, list]) => `<div class="mr-grp" title="${esc(g || 'na raiz')}">${esc(g || 'Na raiz')}<span>${list.length}</span></div>` + order(list).map(sec).join('')).join('') : order(repos).map(sec).join(''));
  const byPath = (p) => repos.find(r => r.path === p);
  body.querySelectorAll('.section.repo').forEach(el => {
    const r = byPath(el.dataset.r);
    el.onclick = () => { VREPO.open.has(r.path) ? VREPO.open.delete(r.path) : VREPO.open.add(r.path); renderRepos(body); };
    el.oncontextmenu = (e) => repoMenu(e, r);
  });
  body.querySelectorAll('.mr-files').forEach(async (box) => {
    const r = byPath(box.dataset.rf);
    if (!VREPO.files.has(r.path)) { await repoFiles(r); if (box.isConnected && S.tool === 'changes') renderRepos(body); return; }
    box.querySelectorAll('.row.chg').forEach(row => { row.onclick = () => repoDiff(r, row.dataset.p); row.oncontextmenu = (e) => repoFileMenu(e, r, row.dataset.p, { mode: 'working' }); });
  });
}
// arquivos mudaram no disco: numa pasta de repositórios, o resumo é lido de novo (no máximo a cada 20 s)
BS.hooks.on('project:refresh', () => { if (!S.project || S.project.vcs) return; if (VREPO.for !== S.project.path) reposLoad(); else if (Date.now() - VREPO.at > 20000) reposLoad(true); });
function histAct(a, c) {
  if (a === 'local') return compare(c.id, null);
  if (a === 'base') { VC.base = VC.base === c.id ? null : c.id; if (VC.base) toast(`Base: ${c.hash}. Agora escolha o outro commit (⇄ base)`); return renderTool(); }
  if (a === 'cmp') { const b = VC.base; const older = S.log.findIndex(l => l.id === b) > S.log.findIndex(l => l.id === c.id); return older ? compare(b, c.id) : compare(c.id, b); }
}
function commitMenu(e, c) {
  if (!c) return;
  const f = VC.hist.file;
  showMenu(e, BS.hooks.apply('menu:commit', [
    { label: 'Ver arquivos do commit', icon: I.commit, action: () => openAtCommit(c).then(() => openTool('changes')) },
    ...(f ? [{ label: 'Diff de ' + f.split('/').pop() + ' neste commit', icon: I.diff, action: () => openAtCommit(c, c.path || f) }, { label: 'Comparar ' + f.split('/').pop() + ' deste commit com o local', icon: I.diff, action: () => compare(c.id, null, f) }] : []),
    { label: 'Comparar com o local', icon: I.diff, action: () => compare(c.id, null) },
    VC.base && VC.base !== c.id ? { label: 'Comparar com a base marcada (' + refShort(VC.base) + ')', icon: I.diff, action: () => histAct('cmp', c) } : { label: VC.base === c.id ? 'Desmarcar como base' : 'Marcar como base para comparar', icon: I.diff, action: () => histAct('base', c) },
    '-',
    { label: 'Copiar hash', icon: I.copy, action: () => copyText(c.id || c.hash) },
    { label: 'Copiar mensagem', icon: I.copy, action: () => copyText(c.subject) },
  ], c), `${c.hash} · ${c.author}`);
}

// ----- quem mudou esta linha -----
async function blameAt(t, line) {
  const k = `${t.project}|${t.path}|${t.model.getAlternativeVersionId()}|${line}`;
  if (VC.blame.cache.has(k)) return VC.blame.cache.get(k);
  const opt = t.dirty ? { method: 'POST', body: t.model.getValue(), quiet: true } : { quiet: true };
  const b = await api('blame', { project: t.project, file: t.path, line }, opt);
  vcPut(VC.blame.cache, 400, k, b);
  return b;
}
const blameTab = () => { const t = S.active; return t && t.mode === 'editor' && !t.virtual && t.model && S.project && S.project.vcs && t.project === S.project.path ? t : null; };
async function blameMenu() {
  const t = blameTab(); if (!t) return toast('Abra um arquivo de um projeto com Git ou SVN');
  const pos = editor.getPosition();
  let b; try { b = await blameAt(t, pos.lineNumber); } catch (e) { return toast(e.message); }
  if (!b.commit) return toast('Esta linha ainda não foi commitada');
  const c = b.commit, sp = editor.getScrolledVisiblePosition(pos), r = editor.getDomNode().getBoundingClientRect();
  const ev = { clientX: r.left + (sp ? sp.left : 40), clientY: r.top + (sp ? sp.top + sp.height : 40), preventDefault() {}, stopPropagation() {} };
  showMenu(ev, [
    { label: 'Ver esta mudança (diff no commit, nesta linha)', icon: I.diff, action: () => openAtCommit(c, t.path, b.line) },
    { label: 'Ver todos os arquivos do commit', icon: I.commit, action: () => openAtCommit(c).then(() => openTool('changes')) },
    { label: 'O que mudou no arquivo desde este commit', icon: I.diff, action: () => compare(c.id, null, t.path) },
    { label: 'Histórico deste arquivo', icon: I.hist, action: () => fileHistory(t.path) },
    '-',
    { label: 'Copiar hash', icon: I.copy, action: () => copyText(c.id || c.hash) },
  ], `${c.hash} · ${c.author}, ${c.when}: ${c.subject}`);
}
// no Git, o fim da linha do cursor mostra quem mexeu nela por último (desliga em "Quem mudou esta linha", botão direito)
function blameInline() {
  clearTimeout(VC.blame.t);
  const ed = editor; if (!ed) return;
  // coleção do editor (o texto injetado de model.deltaDecorations não é desenhado); trocar de aba já a limpa
  const col = VC.blame.col || (VC.blame.col = ed.createDecorationsCollection());
  const clear = () => col.clear();
  const t = blameTab();
  if (!VC.blame.on || !t || S.project.vcs !== 'git' || t.model.getLineCount() > 50000) return clear();
  const line = ed.getPosition() && ed.getPosition().lineNumber; if (!line) return clear();
  VC.blame.t = setTimeout(async () => {
    let b; try { b = await blameAt(t, line); } catch { return clear(); }
    if (S.active !== t || !ed.getPosition() || ed.getPosition().lineNumber !== line || ed.getModel() !== t.model) return;
    const c = b.commit; if (!c) return clear(); // linha nova, ainda fora do Git: sem texto no fim dela
    const text = `${c.author}, ${c.when} · ${c.subject}`;
    const end = t.model.getLineMaxColumn(line);
    col.set([{ range: new monaco.Range(line, end, line, end), options: { showIfCollapsed: true, after: { content: '\u2003' + (text.length > 90 ? text.slice(0, 89) + '…' : text), inlineClassName: 'bs-blame' } } }]);
  }, 450);
}

// ----- comparar dois arquivos, ou um arquivo com a área de transferência -----
// o lado direito é a própria aba do arquivo (editar ali é editar o arquivo), como o diff EXTERNO (sync.js)
async function compareWith(rightPath, leftText, leftName, key) {
  ensureEditors();
  await openFile(rightPath, 'editor');
  const tab = S.tabs.find(t => t.key === tabKey(rightPath, 'editor') && t.project === S.project.path);
  if (!tab || !tab.model) return;
  const k = rightPath + '::cmp:' + key;
  const old = S.tabs.find(t => t.key === k); if (old) closeTab(old);
  const x = { key: k, path: rightPath, mode: 'diff', owner: tab, project: tab.project, lang: tab.lang, changeMode: 'cmp', cmpLabel: 'COMPARAR', editable: true, model: tab.model, original: monaco.editor.createModel(leftText, tab.lang),
    cmpNote: `Esquerda: <b>${esc(leftName)}</b> (só leitura) · direita: <b>${esc(rightPath.split('/').pop())}</b>, editável. As setas do meio trazem cada trecho da esquerda.` };
  Object.defineProperty(x, 'problems', { get: () => tab.problems });
  Object.defineProperty(x, 'dirty', { get: () => tab.dirty, set() {} });
  S.tabs.splice(S.tabs.indexOf(tab) + 1, 0, x);
  activate(x);
}
async function compareFiles(leftPath, rightPath) {
  let f; try { f = await api('file', { project: S.project.path, file: leftPath }); } catch (e) { return toast(e.message); }
  if (f.binary || f.tooBig) return toast('Não dá para comparar: ' + (f.binary ? 'arquivo binário' : 'arquivo grande demais'));
  const open = S.tabs.find(t => t.key === tabKey(leftPath, 'editor') && t.project === S.project.path && t.model); // aberto: com o que ainda não foi salvo
  compareWith(rightPath, open ? open.model.getValue() : f.content, leftPath, 'file:' + leftPath);
}
async function compareClipboard(path) {
  let text; try { text = await navigator.clipboard.readText(); } catch { return toast('Não deu para ler a área de transferência'); }
  if (!text) return toast('A área de transferência está vazia');
  compareWith(path, text, 'área de transferência', 'clip');
}
const cmpItems = (path) => {
  if (!S.project) return [];
  const m = VC.mark && VC.mark.project === S.project.path && VC.mark.path !== path ? VC.mark.path : null;
  return [{ label: 'Comparar com…', icon: I.diff, sub: [
    ...(m ? [{ label: 'Com ' + m.split('/').pop() + ' (marcado)', icon: I.diff, action: () => compareFiles(m, path) }] : []),
    { label: 'Marcar para comparar', icon: I.diff, action: () => { VC.mark = { project: S.project.path, path }; toast(path.split('/').pop() + ' marcado. Botão direito em outro arquivo: Comparar com… › ' + path.split('/').pop()); } },
    { label: 'Com a área de transferência', icon: I.copy, action: () => compareClipboard(path) },
    ...(S.project.vcs ? [
      { label: 'Com uma versão do histórico…', icon: I.hist, action: () => fileHistory(path) },
    ] : []),
  ] }];
};
BS.hooks.filter('menu:file', (items, ctx) => ctx && !ctx.isDir ? [...items, '-', ...cmpItems(ctx.rel)] : items);
BS.hooks.filter('menu:tab', (items, t) => t && !t.virtual && t.mode !== 'view' && t.project === S.project?.path ? [...items, '-', ...cmpItems(t.path), ...(S.project.vcs ? [{ label: 'Histórico do arquivo', icon: I.hist, action: () => fileHistory(t.path) }] : [])] : items);

BS.hooks.on('editor:ready', (ed) => {
  ed.addAction({ id: 'bs.blame', label: 'Quem mudou esta linha?', keybindings: [monaco.KeyMod.Alt | monaco.KeyMod.Shift | monaco.KeyCode.KeyB], contextMenuGroupId: 'navigation', contextMenuOrder: 7, run: () => blameMenu() });
  ed.addAction({ id: 'bs.filehist', label: 'Histórico deste arquivo', contextMenuGroupId: 'navigation', contextMenuOrder: 8, run: () => fileHistory() });
  ed.onDidChangeCursorPosition(() => blameInline());
  ed.onDidChangeModel(() => blameInline());
});
// o modo Comparar não fica guardado de uma sessão para outra (a base não é salva)
if (S.changeMode === 'range' && !S.base) S.changeMode = 'working';
BS.hooks.on('project:select', () => { VC.hist.file = null; VC.hist.q = ''; VC.hist.fold = false; VC.hist.at = null; VC.base = null; S.base = null; S.revInfo = null; });
BS.actions.add([
  { label: 'Quem mudou esta linha? (blame)', k: 'Alt+Shift+B', run: () => blameMenu(), icon: I.hist },
  { label: 'Histórico do arquivo aberto', k: '', run: () => fileHistory(), icon: I.hist },
  { label: (VC.blame.on ? 'Desligar' : 'Ligar') + ' o autor da linha no fim da linha (Git)', k: '', run: () => { VC.blame.on = !VC.blame.on; store.set('blameInline', VC.blame.on); blameInline(); toast(VC.blame.on ? 'Autor da linha ligado' : 'Autor da linha desligado'); } },
  { label: 'Comparar com o local a partir de um commit…', k: '', run: () => showHistory(), icon: I.diff },
]);
BS.vcs = { files: vcFiles, diff: vcDiff, goCommit, openAtCommit, compare, fileHistory, showHistory, blame: blameMenu, compareFiles, compareClipboard, repos: reposLoad, repoDiff, repoMenu, remoteCheck, remoteAll, midName, repoGroups, syncHtml, repoFileMenu, repoRel, dayLabel, avatar, statBar, chgRow };
