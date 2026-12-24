(text, field) => {
  const st = window.__bsAsk || (window.__bsAsk = { done: false, value: '' });
  if (st.done) { const h = document.getElementById('bs-ask'); if (h) h.remove(); return st; }
  if (document.getElementById('bs-ask') || !document.documentElement) return st;
  const host = document.createElement('div'); host.id = 'bs-ask';
  host.style.cssText = 'all:initial;position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;';
  const sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = '<style>.box{display:flex;flex-direction:column;gap:10px;width:min(420px,86vw);padding:14px 16px;border-radius:14px;background:#14161cf7;color:#e6e8ee;font:14px "Segoe UI",system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.5),0 0 0 2px #4c8dff}' +
    '.top{display:flex;align-items:center;gap:8px;color:#9fb7ff;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}.dot{width:9px;height:9px;border-radius:50%;background:#4c8dff;animation:p 1.4s infinite}@keyframes p{50%{opacity:.35}}' +
    'p{margin:0;line-height:1.4;white-space:pre-wrap}form{display:flex;gap:8px}input{all:unset;flex:1;min-width:0;padding:9px 11px;border-radius:9px;background:#fff;color:#111;font:16px "Segoe UI",system-ui,sans-serif}' +
    'button{all:unset;cursor:pointer;padding:9px 16px;border-radius:9px;background:#4c8dff;color:#fff;font-weight:600;text-align:center}button:hover{background:#6aa0ff}</style>' +
    '<div class="box"><div class="top"><span class="dot"></span><span>O fluxo está esperando você</span></div><p></p><form><input autocomplete="off"><button type="submit"></button></form></div>';
  sh.querySelector('p').textContent = text;
  const input = sh.querySelector('input'), form = sh.querySelector('form');
  sh.querySelector('button').textContent = field ? 'Enviar' : 'Continuar';
  if (!field) input.remove();
  form.addEventListener('submit', (e) => { e.preventDefault(); if (field && !input.value.trim()) { input.focus(); return; } st.value = field ? input.value : ''; st.done = true; host.remove(); });
  for (const k of ['keydown', 'keyup', 'keypress']) host.addEventListener(k, (e) => e.stopPropagation());
  document.documentElement.appendChild(host);
  if (field) setTimeout(() => input.focus(), 50);
  return st;
}