'use strict';
// ===== Confiar numa pasta =====
// Uma pasta que veio de fora pode trazer, na configuração dela, programas para rodar. Até a pessoa dizer que confia, o
// núcleo só lê e edita: sem Git, servidores de linguagem, ferramentas nem tarefas. A pergunta aparece na primeira vez
// que a pasta é aberta; a resposta mora na pasta do BlueScreen e muda pelo item "Só edição" da barra de status.
(() => {
  const st = BS.status.add({ id: 'stTrust', title: 'Esta pasta está só para edição: nada dela roda. Clique para mudar', onclick: () => S.project && ask(S.project.path) });
  st.hidden = true;
  const paint = () => { st.hidden = !S.trust || S.trust === 'sim' || !S.project; st.className = 's trust-off'; st.textContent = 'Só edição'; };
  // quiet: a janela de um documento, que não pergunta nada
  async function check(path, quiet) {
    let r = null;
    if (!S.remote) { try { r = await api('trust', { project: path }, { quiet: true }); } catch { /* um núcleo sem esta pergunta */ } }
    S.trust = r ? r.answer : 'sim';
    paint();
    if (r && r.answer === 'perguntar' && !quiet) ask(path, r);
  }
  async function ask(path, r) {
    if (!r) { try { r = await api('trust', { project: path }); } catch (e) { return toast(e.message, 'err'); } }
    dialog('trustDlg', `<div class="dlg-hd"><span class="dlg-ic">${I.open}</span><div><h3>Você confia nesta pasta?</h3><p class="trust-dir">${esc(r.folder)}</p></div></div>
      <p class="trust-p">Uma pasta baixada ou recebida pode trazer programas escondidos na configuração dela. Se você confiar, estes passam a rodar nela e em tudo o que há dentro:</p>
      <ul class="trust-l">${r.runs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="trust-p">Só editando, você abre, busca, muda e salva os arquivos normalmente.</p>
      <div class="actions"><button class="chip" id="trYes">Confiar nesta pasta</button><button class="chip primary" id="trNo">Só editar</button></div>`, (el) => {
      const say = (yes) => async () => {
        try { const a = await api('trust', { project: path }, { method: 'POST', body: JSON.stringify({ trust: yes }) }); el.hidden = true; await answered(path, a.answer); }
        catch (e) { toast(e.message, 'err'); }
      };
      el.querySelector('#trYes').onclick = say(true); el.querySelector('#trNo').onclick = say(false);
      el.querySelector('#trNo').focus();
    });
  }
  // o que esperava a resposta começa agora, ou deixa de valer
  async function answered(path, answer) {
    if (!S.project || S.project.path !== path) return;
    const before = S.trust; S.trust = answer; paint();
    if ((before === 'sim') === (answer === 'sim')) return;
    // a página recomeça com a resposta nova: o que já roda para, e o que não rodou começa
    if (S.tabs.some(t => t.dirty)) { BS.hooks.run('project:select', S.project); return refreshProject(); }
    location.reload();
  }
  BS.trust = { check, ask, ok: () => !S.trust || S.trust === 'sim' };
  BS.hooks.on('project:select', paint);
})();
