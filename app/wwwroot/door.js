// A prova de que esta página entrou pelo BlueScreen. O núcleo a põe em data-chave quando o endereço traz uma entrada
// que vale uma vez; aqui ela fica guardada para esta origem (endereço e porta), e nenhum outro servidor desta máquina
// a recebe, como receberia um cookie. São duas: a do cabeçalho vale para tudo; a dos arquivos só lê, e vai no endereço
// de imagens, vídeos e scripts, que não levam cabeçalho.
const door = (() => {
  const me = document.currentScript, NAME = 'entrada', given = me.dataset.chave;
  me.removeAttribute('data-chave');
  if (given === '') return { url: (u) => u, keep() {} }; // núcleo sem entrada
  const at = new URL(location.href);
  if (at.searchParams.has('entrar')) { at.searchParams.delete('entrar'); history.replaceState(history.state, '', at); }
  let kept = '';
  try { if (given !== '-') localStorage.setItem(NAME, given); kept = localStorage.getItem(NAME) || ''; } catch { kept = given; }
  let [key, files] = kept.split('.');
  // o segredo de quem entrou com o PIN, pela rede
  const keep = (v) => { [key, files] = v.split('.'); try { localStorage.setItem(NAME, v); } catch { /* vale até recarregar */ } };
  const ours = (u) => u.origin === location.origin && /^\/(api|plugins)\//.test(u.pathname);
  const plain = window.fetch.bind(window);
  window.fetch = (what, opt) => {
    const r = what instanceof Request; if (!ours(new URL(r ? what.url : what, location.href))) return plain(what, opt);
    const h = new Headers((opt && opt.headers) || (r ? what.headers : undefined)); h.set('x-bluescreen-chave', key || '');
    return plain(what, { ...opt, headers: h });
  };
  // um WebSocket só deixa escolher o endereço e o subprotocolo: o segredo vai neste, para não aparecer em endereço nenhum
  const Socket = window.WebSocket, http = (u) => new URL(new URL(u, location.href).href.replace(/^ws/, 'http'));
  window.WebSocket = class extends Socket { constructor(u, p) { super(u, ours(http(u)) ? ['bluescreen', key || '0'] : p || []); } };
  // os eventos de um plugin: um pedido com o cabeçalho traz o endereço, só deles, em que se escuta
  const Events = window.EventSource;
  class PluginEvents {
    constructor(u) { this.url = u; this.readyState = 0; this.waiting = []; this.start(); }
    async start() {
      const r = await fetch(this.url, { headers: { accept: 'text/event-stream' } }).catch(() => null); if (this.readyState === 2) return;
      const at = r && r.headers.get('x-bluescreen-stream');
      if (!at) { if (r) this.readyState = 2; else setTimeout(() => this.readyState !== 2 && this.start(), 3000); if (this.onerror) this.onerror(new Event('error')); return; }
      const s = this.inner = new Events(at);
      for (const n of ['open', 'message', 'error']) s['on' + n] = (e) => { this.readyState = s.readyState; if (this['on' + n]) this['on' + n](e); };
      this.waiting.forEach((w) => s.addEventListener(...w));
    }
    addEventListener(...w) { if (this.inner) this.inner.addEventListener(...w); else this.waiting.push(w); }
    removeEventListener(n, f) { if (this.inner) this.inner.removeEventListener(n, f); this.waiting = this.waiting.filter((w) => w[0] !== n || w[1] !== f); }
    close() { this.readyState = 2; if (this.inner) this.inner.close(); }
  }
  window.EventSource = new Proxy(Events, { construct: (E, a) => ours(new URL(a[0], location.href)) ? new PluginEvents(a[0]) : new E(...a) });
  const url = (u) => { const x = new URL(u, location.href); if (ours(x) && files) x.searchParams.set('chave', files); return x.href; };
  // um plugin que monta o endereço da imagem por conta própria
  addEventListener('error', (e) => {
    const t = e.target; if (!t || !/^(IMG|VIDEO|AUDIO|SOURCE)$/.test(t.tagName || '')) return;
    const u = new URL(t.src, location.href); if (ours(u) && !u.searchParams.has('chave')) t.src = url(u);
  }, true);
  return { url, keep };
})();
