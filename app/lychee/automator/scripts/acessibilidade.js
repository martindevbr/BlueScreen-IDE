(() => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, out = [], name = (e) => (e.innerText || e.getAttribute('aria-label') || e.getAttribute('title') || e.value || (e.querySelector('img[alt]') || {}).alt || '').trim();
  const add = (list, msg) => { const n = list.filter(seen).length; if (n) out.push(n + ' ' + msg); };
  if (!document.documentElement.lang) out.push('a página não diz o idioma (atributo lang)');
  if (!document.title.trim()) out.push('a página não tem título');
  add([...document.querySelectorAll('img:not([alt])')], 'imagem(ns) sem texto alternativo (alt)');
  add([...document.querySelectorAll('button, a[href], [role=button]')].filter(e => !name(e)), 'botão(ões) ou link(s) sem nome');
  add([...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.getAttribute('title')), 'campo(s) de formulário sem rótulo');
  if (!document.querySelector('h1')) out.push('a página não tem um título principal (h1)');
  return out;
})()