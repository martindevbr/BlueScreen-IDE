// O ambiente com que um núcleo de teste nasce: só o que o Windows precisa e o que é do BlueScreen. O resto do ambiente de
// quem testa (chaves, contas, senhas) fica de fora, e nada dele aparece numa resposta ou num registro.
export const clean = more => ({ ...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(path|systemroot|temp|userprofile|bluescreen_.*)$/i.test(k))), ...more });
