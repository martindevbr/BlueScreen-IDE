// A prova de que esta página entrou pelo BlueScreen. O núcleo a põe em data-chave quando o endereço traz uma entrada
// que vale uma vez; aqui ela fica guardada para esta origem (endereço e porta), e nenhum outro servidor desta máquina
// a recebe, como receberia um cookie. São duas: a do cabeçalho vale para tudo; a dos arquivos só lê, e vai no endereço
// de imagens, vídeos e scripts, que não levam cabeçalho.
const door = (() => {
  const me = document.currentScript, NAME = 'entrada', given = me.dataset.chave;
  me.removeAttribute('data-chave');
  if (given === '') return { url: (u) => u }; // núcleo sem entrada
  const at = new URL(location.href);
  if (at.searchParams.has('entrar')) { at.searchParams.delete('entrar'); history.replaceState(history.state, '', at); }
  let kept = '';
  try { if (given !== '-') localStorage.setItem(NAME, given); kept = localStorage.getItem(NAME) || ''; } catch { kept = given; }
  const [key, files] = kept.split('.');
  const ours = (u) => u.origin === location.origin && /^\/(api|plugins)\//.test(u.pathname);
  const signed = (u, k) => { const x = new URL(u, location.href); if (ours(x) && k) x.searchParams.set('chave', k); return x.href; };
  const plain = window.fetch.bind(window);
  window.fetch = (what, opt) => {
    const r = what instanceof Request; if (!ours(new URL(r ? what.url : what, location.href))) return plain(what, opt);
    const h = new Headers((opt && opt.headers) || (r ? what.headers : undefined)); h.set('x-bluescreen-chave', key || '');
    return plain(what, { ...opt, headers: h });
  };
  const Socket = window.WebSocket, Events = window.EventSource;
  // o WebSocket da IDE e os eventos de um plugin; os de outros servidores ficam como estão
  const http = (u) => String(u).replace(/^ws/, 'http');
  window.WebSocket = class extends Socket { constructor(u, p) { const x = new URL(http(new URL(u, location.href).href)); super(ours(x) ? signed(x, key).replace(/^http/, 'ws') : u, p || []); } };
  window.EventSource = class extends Events { constructor(u, o) { super(signed(u, key), o); } };
  const url = (u) => signed(u, files);
  // um plugin que monta o endereço da imagem por conta própria
  addEventListener('error', (e) => {
    const t = e.target; if (!t || !/^(IMG|VIDEO|AUDIO|SOURCE)$/.test(t.tagName || '')) return;
    const u = new URL(t.src, location.href); if (ours(u) && !u.searchParams.has('chave')) t.src = url(u);
  }, true);
  return { url };
})();
