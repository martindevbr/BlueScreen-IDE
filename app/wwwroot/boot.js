'use strict';
// ===== A abertura: sessão, plugins, projeto da última vez, janela de documento e o PIN da rede. =====
const splash = (t) => { if (window.BS_SPLASH) t ? BS_SPLASH.step(t) : BS_SPLASH.done(); };
async function boot() {
  splash('Conectando…');
  const sess = await fetch('/api/session').then(r => r.json()).catch(() => { throw new Error('o servidor do BlueScreen não respondeu'); });
  S.remote = !!sess.remote;
  if (sess.remote && !sess.authed) { splash(); showLogin(); return; }
  if (await rcRecall()) return; // recarrega com o que a página lembrava, ainda atrás da tela de abertura
  try { await start(); } finally { splash(); }
  // a janela recarregou para aplicar um plugin: a tela de onde ele foi ligado (a loja) volta para a frente
  if (S.reopenPage) { BS.pages.open(S.reopenPage); S.reopenPage = null; }
}
async function start() {
  S.started = true;
  const cfg = await api('config');
  if (!S.root) S.root = cfg.root;
  S.net = cfg.network; S.hostName = cfg.host; renderNet(); BS.version = cfg.version;
  splash('Carregando plugins…');
  await BS.plugins.load(cfg.plugins); // plugins antes de tudo: eles registram painéis, atalhos e cards
  const reopen = store.get('reopenTool', null);
  if (reopen) { store.set('reopenTool', null); const d = BS.tools.get(reopen); if (d && !d.toggle) { if (d.page && !d.render) S.reopenPage = d.page; else S.tool = reopen; } }
  if (DOC) { await docMode(DOC); return BS.hooks.run('app:started'); }
  if (STUDIO) return studioMode();
  renderStrip();
  splash('Lendo os projetos…');
  // a abertura não espera o Git, nem o de cada projeto da lista nem o do que se abre: ele chega depois e atualiza a tela
  const asked = new URLSearchParams(location.search).get('projeto'); // janela aberta já com uma pasta
  const lastProj = asked || store.get('project', null);
  await loadProjects(false, lastProj);
  if (lastProj) splash('Abrindo ' + fileName(lastProj) + '…');
  if (S.project) { /* usuário já escolheu enquanto carregava */ }
  else if (asked) await openProject(asked, false);
  else if (lastProj && S.projects.find(p => p.path === lastProj)) await selectProject(lastProj, false);
  else if (lastProj && S.outside.has(lastProj)) await openProject(lastProj, false);
  else if (S.projects.length === 1) await selectProject(S.projects[0].path, false);
  renderTool(); renderDashboard();
  welcomeMode(!S.project);
  BS.hooks.run('app:started');
}
// ===== Janela de documento (BlueScreen.exe --doc, o "Abrir com" do Windows) =====
// Só o arquivo, na tela inteira: sem projetos, árvore, painéis nem abas. A pasta do arquivo faz o papel de projeto
// (sem Git, sem índice), e fechar o documento fecha a janela, perguntando antes se há alterações não salvas.

function docMode(file) {
  document.body.classList.add('doc-mode');
  const i = file.search(/[\\/][^\\/]*$/), name = file.slice(i + 1);
  const dir = /^[A-Za-z]:$/.test(file.slice(0, i)) ? file.slice(0, i + 1) : file.slice(0, i); // C:\planilha.csv: a pasta é C:\, não C:
  S.project = { path: dir, name: fileName(dir) || dir, vcs: null };
  $('#projName').textContent = name; $('#projChip').title = file;
  welcomeMode(false); syncUnsaved();
  // sem nada a perder, a janela fecha direto (até no meio da leitura do arquivo, quando a aba ainda nem terminou de abrir)
  if (BS.trust) BS.trust.check(dir, true); // só edição, sem perguntar, até a pasta ser aberta na IDE
  window.BS_DOC_CLOSE = () => S.tabs.some(losesWork) ? askClose(S.tabs.slice()) : desktop({ type: 'close' });
  return openFile(name, 'editor');
}
// neste PC não há PIN: um 401 quer dizer que o BlueScreen foi aberto de novo e esta aba é a de antes
function showLogin() {
  if (S.remote === undefined) return; // um 401 antes de /api/session responder: é boot() que diz se há PIN
  if (!S.remote) { if (!$('#oldTab')) dialog('oldTab', dlgHead(I.open, 'Abra pelo BlueScreen', 'O programa foi aberto de novo depois desta aba, ou ela não entrou por ele. Copie o que não salvou e abra a IDE pelo atalho.')); return; }
  $('#login').hidden = false; $('#loginPin').focus();
}
$('#loginBtn').onclick = async () => {
  const r = await fetch('/api/login', { method: 'POST', body: JSON.stringify({ pin: $('#loginPin').value.trim() }) });
  // login de novo no meio do uso (a sessão expirou): recarrega, em vez de rodar start() de novo (plugins em dobro)
  if (r.ok) { const j = await r.json().catch(() => ({})); if (j.entrada) door.keep(j.entrada); $('#login').hidden = true; if (S.started) location.reload(); else start(); }
  else { let m = 'PIN incorreto'; try { m = (await r.json()).error || m; } catch {} $('#loginErr').textContent = m; }
};
$('#loginPin').addEventListener('keydown', e => e.key === 'Enter' && $('#loginBtn').click());
