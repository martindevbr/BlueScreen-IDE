(q) => {
  // comum.js
  const first = [...document.querySelectorAll(q)]; if (first.length) return first;
  return roots().slice(1).flatMap((r) => { try { return [...r.querySelectorAll(q)]; } catch (x) { return []; } });
}