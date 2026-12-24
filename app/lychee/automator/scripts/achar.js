(sel) => {
  const roots = () => { const out = []; const walk = (root) => { out.push(root); for (const e of root.querySelectorAll('*')) { if (e.shadowRoot) walk(e.shadowRoot); else if (e.tagName === 'IFRAME' || e.tagName === 'FRAME') { try { if (e.contentDocument && e.contentDocument.documentElement) walk(e.contentDocument); } catch (x) { } } } }; walk(document); return out; };
  let deepRoots = null;
  const rootsOf = (deep) => deep ? (deepRoots || (deepRoots = roots())) : [document];
  const all = (q, deep) => { if (!deep) return [...document.querySelectorAll(q)]; const out = []; for (const r of rootsOf(true)) { try { out.push(...r.querySelectorAll(q)); } catch (x) { } } return out; };
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && ((e.ownerDocument && e.ownerDocument.defaultView) || window).getComputedStyle(e).visibility !== 'hidden'; };
  // rotulo=Tempo de resposta: o valor que fica ao lado de um texto fixo da tela (o campo do rótulo, a célula seguinte, o próximo texto)
  const rl = /^r[oó]tulo\s*=\s*(.+)$/i.exec(sel);
  if (rl) {
    const n = (t) => String(t || '').trim().replace(/\s+/g, ' ').replace(/:$/, '').toLowerCase(), want = n(rl[1]);
    const leaf = (e) => ![...e.children].some((c) => (c.innerText || '').trim());
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const near = (root) => {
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
    for (const deep of [false, true]) for (const r of rootsOf(deep)) { const v = near(r); if (v) return v; }
    return null;
  }
  const m = /^texto\s*=\s*(.+)$/i.exec(sel);
  if (!m) { for (const deep of [false, true]) { const list = all(sel, deep); const hit = list.find(seen) || list[0]; if (hit) return hit; } return null; }
  const want = m[1].trim().replace(/\s+/g, ' ').toLowerCase();
  const label = (e) => [e.innerText, e.value, e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title'), e.getAttribute('name')].filter(x => typeof x === 'string').map(x => x.trim().replace(/\s+/g, ' ').toLowerCase());
  const groups = ['button, a, input[type=submit], input[type=button], [role=button], [role=link], [role=tab], [role=menuitem], [role=option], [role=checkbox], [role=switch], [role=treeitem]', 'input, textarea, select, label, summary', 'h1, h2, h3, h4, li, td, th, span, p, div'];
  // o texto exato vale mais que o parecido, esteja na página ou dentro de um quadro
  for (const exact of [true, false]) for (const deep of [false, true]) for (const g of groups) {
    const hit = all(g, deep).filter(e => (e.textContent || '').length < 2000 && label(e).some(t => exact ? t === want : t.includes(want)) && seen(e));
    // o mais de dentro: a caixa em volta de um botão tem o mesmo texto que ele
    if (hit.length) return hit.filter(e => !hit.some(o => o !== e && e.contains(o))).sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
  }
  return null;
}