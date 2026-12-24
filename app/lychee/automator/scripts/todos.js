(q) => {
  const first = [...document.querySelectorAll(q)]; if (first.length) return first;
  const out = []; const walk = (root, self) => { if (self) { try { out.push(...root.querySelectorAll(q)); } catch (x) { } } for (const e of root.querySelectorAll('*')) { if (e.shadowRoot) walk(e.shadowRoot, true); else if (e.tagName === 'IFRAME' || e.tagName === 'FRAME') { try { if (e.contentDocument && e.contentDocument.documentElement) walk(e.contentDocument, true); } catch (x) { } } } };
  walk(document, false);
  return out;
}