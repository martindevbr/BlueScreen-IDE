// Um núcleo de teste nunca herda as chaves de quem roda o teste (o mesmo de juntos.py). Quem importa isto fica só com o
// que está aqui; `core()` é o ambiente de um núcleo, sem os parâmetros dos próprios testes.
const own = k => /^(PATH|SYSTEMROOT|SYSTEMDRIVE|TEMP|USERPROFILE|BLUESCREEN_.*)$/i.test(k);
if (process.env.LOCALAPPDATA) process.env.LYCHEE_PKG ??= `${process.env.LOCALAPPDATA}\\lychee\\pkg`; // os pacotes baixados
for (const k of Object.keys(process.env)) if (!own(k) && !/^(LAB|LYCHEE_HOST|LYCHEE_PKG|PROVA|AGENTE|WV|LISTA)$/i.test(k)) delete process.env[k];
export const core = (more = {}) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => own(k))), ...more });
