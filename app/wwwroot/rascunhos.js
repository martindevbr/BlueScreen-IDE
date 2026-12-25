'use strict';
// ===== O que não foi salvo sobrevive a uma queda =====
// Pouco depois de cada pausa na digitação (e no máximo 2 s depois), o texto vai para o núcleo, que o guarda na pasta da
// IDE. Sai de lá quando o arquivo é salvo, quando se fecha sem salvar ou quando o texto volta a ser o do disco. Ao abrir,
// o que ficou de uma janela que morreu volta para as abas: com o cursor e, se o arquivo mudou no disco nesse meio tempo,
// pela mesma mesclagem (e a mesma tela de conflito) do sync.js.
// Cada janela tem um nome próprio, e só leva os rascunhos das que não existem mais.
const RC = { id: null, REST: 600, LATE: 2000, said: new Set(), list: [], taken: null };
const rcPost = (route, params, body) => api(route, { win: RC.id, ...params }, { method: 'POST', body, quiet: true });
const rcOf = (t) => ({ project: t.project, file: t.path });
const rcTabs = () => S.tabs.filter(t => t.rc);

// o nome da janela: o mesmo depois de recarregar, outro numa aba duplicada
async function rcName() {
  if (S.remote || !navigator.locks) return null;
  let id = sessionStorage.getItem('bs.janela');
  for (;;) {
    id = id || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    const mine = await new Promise(done => navigator.locks.request('bs-janela-' + id, { ifAvailable: true }, (lock) => { done(!!lock); return lock ? new Promise(() => {}) : null; }));
    if (mine) { sessionStorage.setItem('bs.janela', id); return id; }
    id = null;
  }
}
const rcOpen = async () => (await navigator.locks.query()).held.map(l => l.name).filter(n => n.startsWith('bs-janela-')).map(n => n.slice(10)).filter(n => n !== RC.id);

// ----- guardar -----
function rcTouch(t) {
  if (!RC.id || t.owner || t.page || t.virtual || (!t.model && t.kind !== 'big')) return;
  const r = t.rc = t.rc || { chain: Promise.resolve(), since: 0, kept: false };
  clearTimeout(r.timer);
  if (!t.dirty) { r.since = 0; if (r.kept) rcDrop(t); return; }
  if (r.no) return;
  r.since = r.since || Date.now();
  r.timer = setTimeout(() => rcFlush(t), Math.max(0, Math.min(RC.REST, r.since + RC.LATE - Date.now())));
}
function rcQueue(t, job) { const r = t.rc; return r.chain = r.chain.then(job).catch((e) => { if (e.message !== 'login') console.warn('rascunho', t.path, e); }); }
function rcFlush(t) {
  const r = t.rc; clearTimeout(r.timer); r.since = 0;
  return rcQueue(t, async () => {
    if (!t.dirty || r.no || !S.tabs.includes(t)) return;
    if (t.kind === 'big') { await bvCommit(t); return rcSend(t, '', { big: 1 }); }
    const ver = t.model.getAlternativeVersionId();
    if (r.kept && r.ver === ver && r.stamp === t.stamp) return;
    if (t.stamp && (r.stamp !== t.stamp || r.base !== t.saved)) { await rcPost('draft/base', { ...rcOf(t), stamp: t.stamp }, t.saved); r.base = t.saved; }
    if (t.model.isDisposed()) return;
    await rcSend(t, t.model.getValue(), { stamp: t.stamp, enc: t.enc, bom: t.bom ? 1 : null });
    r.ver = ver; r.stamp = t.stamp;
  });
}
async function rcSend(t, text, more) {
  const p = rcCursor(t), x = await rcPost('draft/put', { ...rcOf(t), ...more, line: p.line, col: p.col, top: p.top }, text);
  if (x.kept) { t.rc.kept = true; return; }
  if (x.why === 'segredo' || x.why === 'desligado') t.rc.no = true; // é regra, não problema
  else if (!RC.said.has(t.key)) { RC.said.add(t.key); toast(`${fileName(t.path)}: ${x.why === 'grande' ? 'grande demais para guardar antes de salvar' : 'não há mais espaço para guardar o que não foi salvo'}. Salve para não perder.`, 'err'); }
}
function rcCursor(t) {
  const ed = t.kind === 'big' ? t.bv?.seg && t.bv.ed : editor?.getModel() === t.model ? editor : null, p = ed?.getPosition();
  if (p) t.rc.at = { line: p.lineNumber + (t.kind === 'big' ? t.bv.seg.v0 : 0), col: p.column, top: Math.round(ed.getScrollTop()) };
  return t.rc.at || { line: 1, col: 1, top: 0 };
}
function rcDrop(t) { const r = t.rc; clearTimeout(r.timer); r.kept = false; r.base = r.stamp = null; return rcQueue(t, () => t.dirty && S.tabs.includes(t) ? null : rcPost('draft/drop', rcOf(t))); }

// ----- devolver -----
// Pedidos uma vez só. Quem abre um arquivo espera por eles: o texto que volta entra antes de a aba aceitar a primeira tecla.
const rcTaken = () => RC.taken ??= (async () => {
  try {
    RC.id = await rcName(); if (!RC.id) return RC.list;
    RC.list = (await rcPost('draft/take', { open: (await rcOpen()).join(','), only: DOC || null })).drafts;
  } catch (e) { RC.id = null; console.warn('rascunhos', e); }
  return RC.list;
})();
async function rcRestore() {
  const list = await rcTaken(); if (!list.length) return;
  if (!S.project) await openProject(list[0].project);
  if (!S.project) return;
  const back = [], failed = [];
  for (const d of [...list].reverse()) { try { (await rcBring(d) ? back : failed).push(fileName(d.file)); } catch (e) { console.error('rascunho', d.file, e); failed.push(fileName(d.file)); } }
  if (back.length) toast(`Voltou o que não estava salvo: ${rcNames(back)}`, 'ok');
  if (failed.length) toast(`Há texto não salvo guardado, mas não deu para abrir: ${rcNames(failed)}`, 'err');
}
const rcNames = (l) => l.length > 4 ? `${l.slice(0, 3).join(', ')} e mais ${l.length - 3}` : l.join(', ');
async function rcBring(d) {
  const st = (await apiPost('file/stat', { files: [d.file] }, { project: d.project })).files[d.file];
  if (st) await openFile(d.file, 'editor', d.big ? d.line : undefined, false, d.project); else rcOrphan(d);
  const t = S.tabs.find(x => x.path === d.file && x.project === d.project && (d.big ? x.kind === 'big' : x.key === tabKey(d.file, 'editor', d.project)));
  if (!t) return false;
  if (!st || d.big) rcMark(t, d);
  if (d.big) return true; // as edições já estão no núcleo; a aba as mostra
  if (!st) xsGone(t);
  if (S.active !== t) activate(t);
  if (t.conflict && XS.rule !== 'merge') xsOpenExt(t);
  rcCaret(t);
  rcTouch(t); // o disco pode ter mudado o texto; se ele ficou igual ao do disco, o rascunho sai
  return true;
}
const rcMark = (t, d) => { t.rc = { chain: Promise.resolve(), since: 0, kept: true, back: true, at: { line: d.line, col: d.col, top: d.top } }; };
function rcFill(t) {
  const d = t.mode === 'editor' && t.model && RC.list.find(d => !d.big && !d.used && d.file === t.path && d.project === t.project); if (!d) return;
  rcMark(t, d); rcApply(t, d); d.used = true;
}
// o cursor volta uma vez, no instante em que a aba aparece: depois disso ele é de quem está usando
function rcCaret(t) {
  if (!t.rc?.back || !t.model || editor?.getModel() !== t.model) return;
  const { line, col, top } = t.rc.at; t.rc.back = false;
  editor.setPosition(t.model.validatePosition({ lineNumber: line, column: col }));
  editor.layout(); editor.setScrollTop(top); editor.revealPositionInCenterIfOutsideViewport(editor.getPosition());
}
function rcApply(t, d) {
  const disk = t.saved, same = t.stamp === d.stamp;
  xsApply(t.model, xsNorm(d.text, t.model));
  if (same || t.model.getValue() === disk) return markDirty(t.model);
  t.saved = d.base == null ? disk : xsNorm(d.base, t.model);
  markDirty(t.model);
  if (d.base == null) xsSetConflict(t, disk, null); else xsResolve(t, disk);
}
// o arquivo foi apagado: a aba nasce só com o texto, e salvar o recria
function rcOrphan(d) {
  ensureEditors();
  const t = { key: tabKey(d.file, 'editor', d.project), path: d.file, mode: 'editor', project: d.project, lang: langOf(d.file), changeMode: S.changeMode, editable: true, enc: d.enc || 'utf-8', bom: d.bom, stamp: null };
  t.model = monaco.editor.createModel(d.text, t.lang, tabUri(t)); t.model._tab = t; t.saved = d.text;
  S.tabs.push(t); BS.hooks.run('tab:open', t); activate(t);
}

// ----- recados do núcleo e a cópia do que a página lembra -----
async function rcNotices() {
  if (netAway || S.remote) return; // os recados são de quem está no PC
  let r; try { r = await apiPost('notices', null, {}, { quiet: true }); } catch { return; }
  if (!r.notices.length) return;
  dialog('noticeDlg', `<div class="dlg-hd"><div><h3>${r.notices.length > 1 ? 'Arquivos da IDE recuperados' : 'Um arquivo da IDE foi recuperado'}</h3><p>O que mudou depois da cópia pode precisar ser refeito.</p></div></div>${r.notices.map(n => `<p class="del-msg">${esc(n)}</p>`).join('')}<div class="actions"><span class="spacer"></span><button class="chip primary" data-close>Entendi</button></div>`);
}
// recentes, projeto e preferências vivem no localStorage, que o navegador grava quando quer
const rcMemory = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('bs.') && k !== 'bs.espelho') o[k] = localStorage.getItem(k); } return o; };
const rcHere = () => !S.remote && !DOC && !STUDIO;
// num navegador sem memória, a cópia volta antes de a página abrir: quem já digitou não perde nada com a recarga
async function rcRecall() {
  try {
    if (!rcHere()) return false;
    // a IDE mudou de endereço (instalar/lugar.lych): vale a cópia, e não o que este endereço lembrava de antes
    const moved = new URLSearchParams(location.search).has('lembrar');
    if (!moved && localStorage.getItem('bs.espelho')) return false;
    const old = Object.entries(await api('page/state', {}, { quiet: true })).filter(([k, v]) => k.startsWith('bs.') && typeof v === 'string');
    if (moved && old.length) Object.keys(rcMemory()).forEach(k => localStorage.removeItem(k));
    for (const [k, v] of old) localStorage.setItem(k, v);
    localStorage.setItem('bs.espelho', '1'); // por último: sem ela, a cópia do núcleo não é trocada pela memória vazia
    if (!old.length) { sessionStorage.setItem('bs.mudanca.nova', '1'); return false; } // nunca abriu antes: mudanca.js
    if (moved) location.replace(location.pathname); else location.reload();
    return true;
  } catch { return false; }
}
function rcMirror() {
  if (!rcHere() || !localStorage.getItem('bs.espelho')) return;
  let last = '';
  setInterval(() => { const now = JSON.stringify(rcMemory()); if (now === last || now.length > 4e6) return; last = now; api('page/state', {}, { method: 'POST', body: now, quiet: true }).catch(() => { last = ''; }); }, 5000);
}

BS.drafts = {
  get id() { return RC.id; },
  ready: rcTaken,
  flush: () => Promise.all(rcTabs().filter(t => t.dirty).map(rcFlush)),
  dropAll: async () => { if (!RC.id) return; S.tabs.forEach(t => { if (t.rc) { clearTimeout(t.rc.timer); t.rc.no = true; } }); await Promise.all(rcTabs().map(t => t.rc.chain)); await rcPost('draft/drop', { all: 1 }).catch(() => {}); },
  config: (c) => api('draft/config', {}, { method: 'POST', body: c ? JSON.stringify(c) : '', quiet: true }),
  recheck: () => rcTabs().forEach(t => { t.rc.no = false; t.rc.ver = null; rcTouch(t); }),
};
BS.hooks.on('tab:open', rcFill);
BS.hooks.on('tab:activate', rcCaret);
BS.hooks.on('tab:edit', rcTouch);
// salvo: o núcleo já tirou o rascunho junto; o que foi digitado enquanto salvava começa outro
BS.hooks.on('tab:save', (t) => { if (t.rc) { t.rc.base = t.rc.stamp = null; if (t.dirty) rcTouch(t); else rcDrop(t); } });
// fechada sem salvar de propósito (com o salvamento automático, quem tira é a gravação)
BS.hooks.on('tab:close', (t) => { if (!t.rc) return; clearTimeout(t.rc.timer); if (!t.dirty && RC.id) rcQueue(t, () => rcPost('draft/drop', rcOf(t))); });
BS.hooks.on('app:started', () => { rcMirror(); rcNotices(); return rcRestore(); });
