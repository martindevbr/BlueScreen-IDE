(sel) => {
  // comum.js
  let deepRoots = null;
  const rootsOf = (deep) => deep ? (deepRoots || (deepRoots = roots())) : [document];
  const all = (q, deep) => { if (!deep) return [...document.querySelectorAll(q)]; const out = []; for (const r of rootsOf(true)) { try { out.push(...r.querySelectorAll(q)); } catch (x) { } } return out; };
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && ((e.ownerDocument && e.ownerDocument.defaultView) || window).getComputedStyle(e).visibility !== 'hidden'; };
  const rl = /^r[oó]tulo\s*=\s*(.+)$/i.exec(sel);
  if (rl) {
    for (const deep of [false, true]) for (const r of rootsOf(deep)) { const v = near(rl[1], r); if (v) return v; }
    return null;
  }
  const m = /^texto\s*=\s*(.+)$/i.exec(sel);
  if (!m) { for (const deep of [false, true]) { const list = all(sel, deep); const hit = list.find(seen) || list[0]; if (hit) return hit; } return null; }
  const want = norm(m[1]).toLowerCase();
  // o texto exato vale mais que o parecido, esteja na página ou dentro de um quadro
  for (const exact of [true, false]) for (const deep of [false, true]) for (const g of GROUPS) {
    const hit = all(g, deep).filter(e => (e.textContent || '').length < 2000 && labels(e).some(t => exact ? t === want : t.includes(want)) && seen(e));
    // o mais de dentro: a caixa em volta de um botão tem o mesmo texto que ele
    if (hit.length) return hit.filter(e => !hit.some(o => o !== e && e.contains(o))).sort((a, b) => (a.innerText || '').length - (b.innerText || '').length)[0];
  }
  return null;
}