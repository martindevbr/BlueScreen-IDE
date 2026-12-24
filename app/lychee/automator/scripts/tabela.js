(el, all) => {
  const Q = 'table, [role=grid], [role=table], [role=treegrid]';
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const rowsOf = (t) => [...t.querySelectorAll('tr, [role=row]')].filter(r => r.closest(Q) === t);
  const t = el ? (el.closest(Q) || el.querySelector(Q)) : all(Q).filter(shown).sort((a, b) => rowsOf(b).length - rowsOf(a).length)[0];
  if (!t) return { missing: true };
  const txt = (c) => (c.innerText || c.textContent || '').trim().replace(/\s+/g, ' ');
  const rows = rowsOf(t).map(r => ({ head: !!r.querySelector('th, [role=columnheader]') && !r.querySelector('td, [role=cell], [role=gridcell]'), cells: [...r.querySelectorAll('th, td, [role=columnheader], [role=cell], [role=gridcell], [role=rowheader]')].filter(c => c.closest('tr, [role=row]') === r).map(txt) })).filter(r => r.cells.length);
  if (!rows.length) return { rows: [] };
  const first = rows[0].head ? rows.shift().cells : rows[0].cells.map(() => '');
  const names = []; first.forEach((h, i) => { let n = h || 'coluna' + (i + 1); while (names.includes(n)) n += ' ' + (i + 1); names.push(n); });
  return { rows: rows.filter(r => !r.head).map(r => Object.fromEntries(r.cells.map((c, i) => [names[i] || 'coluna' + (i + 1), c]))) };
}