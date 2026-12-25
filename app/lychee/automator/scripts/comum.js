  // O que o motor (achar.js e todos.js) e o gravador.js dividem: entra no lugar da linha "// comum.js" de cada um.
  const norm = (t) => String(t || '').trim().replace(/\s+/g, ' ');
  // a página e, dentro dela, os componentes (shadow DOM) e os quadros da mesma origem
  const roots = () => { const out = []; const walk = (root) => { out.push(root); for (const e of root.querySelectorAll('*')) { if (e.shadowRoot) walk(e.shadowRoot); else if (e.tagName === 'IFRAME' || e.tagName === 'FRAME') { try { if (e.contentDocument && e.contentDocument.documentElement) walk(e.contentDocument); } catch (x) { } } } }; walk(document); return out; };
  const GROUPS = ['button, a, input[type=submit], input[type=button], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=switch], [role=treeitem]', 'input, textarea, select, label, summary', 'h1, h2, h3, h4, li, td, th, span, p, div'];
  const labels = (e) => [e.innerText, e.value, e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title'), e.getAttribute('name')].filter((x) => typeof x === 'string').map((x) => norm(x).toLowerCase());
  // "rotulo=Tempo de resposta": o valor que fica ao lado de um texto fixo da tela (o campo do rótulo, a célula
  // seguinte, o próximo texto).
  const near = (want, root) => {
    const n = (t) => norm(t).replace(/:$/, '').toLowerCase(); want = n(want);
    const leaf = (e) => !Array.prototype.some.call(e.children, (c) => (c.innerText || '').trim());
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    for (const L of root.querySelectorAll('label,dt,th,td,span,div,p,strong,b,h3,h4,h5,h6')) {
      if ((L.textContent || '').length > 200 || !leaf(L) || n(L.innerText) !== want || !vis(L)) continue;
      if (L.htmlFor && root.getElementById && root.getElementById(L.htmlFor)) return root.getElementById(L.htmlFor);
      if (L.id) { const x = root.querySelector('[aria-labelledby~="' + CSS.escape(L.id) + '"]'); if (x) return x; }
      for (let A = L.parentElement, up = 0; A && up < 4; A = A.parentElement, up++)
        for (const e of A.querySelectorAll('*'))
          if ((L.compareDocumentPosition(e) & 4) && !L.contains(e) && vis(e) && (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || (leaf(e) && n(e.innerText) && n(e.innerText) !== want))) return e;
    }
    return null;
  };
