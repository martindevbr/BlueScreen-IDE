'use strict';
// ===== Tomar o lugar do BlueScreen antigo, e devolver (instalar/lugar.lych) =====
// Mora em Configurações › Sobre. O núcleo sai, troca com a IDE fechada e abre de novo no outro endereço.
(function (bs) {
const SWAP = svg('<path d="M4 8h14M14.5 4.5 18 8l-3.5 3.5"/><path d="M20 16H6M9.5 12.5 6 16l3.5 3.5"/>');

async function row(at, group, line, shut) {
  let st; try { st = await api('lugar', {}, { quiet: true }); } catch { return; }
  if (!st.here && !st.old) return; // sem o antigo não há lugar para tomar
  at.innerHTML = group('BlueScreen antigo', [st.here
    ? line('Este é o BlueScreen deste PC', 'O antigo continua instalado.', '<button type="button" class="chip">Voltar para o antigo</button>')
    : line('Pôr este no lugar dele', st.why || 'Atalhos, "Abrir com" e endereço, com volta.', `<button type="button" class="chip" ${st.why ? 'disabled' : ''}>Trocar</button>`)]);
  at.querySelector('button').onclick = () => { shut(); ask(st); };
}

function ask(st) {
  const list = st.here ? ['O nome, os atalhos, o "Abrir com" e o endereço voltam a ser dele', 'Este continua instalado, com os seus dados, como BlueScreen Lychee'] : st.changes;
  dialog('lugarDlg', dlgHead(SWAP, st.here ? 'Voltar para o BlueScreen antigo?' : 'Pôr este no lugar do antigo?', st.here ? 'O que você fez aqui não vai para ele.' : 'Os arquivos e os dados do antigo não mudam.')
    + `<ul class="lg-list">${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    + (st.here ? '' : '<p class="lg-note">Para voltar: aqui mesmo, ou "Voltar ao BlueScreen antigo" no menu Iniciar. Fluxos ligados nos dois rodam duas vezes se os dois estiverem abertos.</p>')
    + `<div class="actions"><button class="chip" data-close>Cancelar</button><button class="chip primary" data-go>${st.here ? 'Voltar e reiniciar' : 'Trocar e reiniciar'}</button></div>`, (el) => {
    const go = el.querySelector('[data-go]');
    go.onclick = async () => {
      go.disabled = true;
      try {
        if (bs.saveAll) await bs.saveAll();
        if (S.tabs.some(t => t.dirty)) throw new Error('Alguns arquivos não foram salvos. Salve-os e tente de novo.');
        await api('page/state', {}, { method: 'POST', body: JSON.stringify(rcMemory()), quiet: true }); // o outro endereço começa daqui
        await apiPost('lugar', { take: !st.here });
        go.textContent = 'Reiniciando…';
      } catch (e) { go.disabled = false; toastError(e); }
    };
  });
}
bs.lugar = { row };
})(window.BS);
