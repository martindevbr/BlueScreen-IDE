'use strict';
// ===== Linguagens que o Monaco não traz: JSP e Gherkin. =====
// JSP: a gramática de HTML do próprio Monaco com o Java dos scriptlets (<% %>, <%= %>, <%! %>) colorido como Java,
// diretivas <%@ %>, comentários <%-- --%> e EL ${ } / #{ }. Completar tags e atributos: html.js.
function registerJsp() {
  const L = monaco.languages;
  L.register({ id: 'jsp', extensions: ['.jsp', '.jspf', '.tag'], aliases: ['JSP'] });
  // a gramática de HTML só vem com o primeiro JSP aberto
  const html = () => new Promise((ok, no) => require(['vs/basic-languages/html/html'], ok, no));
  L.onLanguage('jsp', () => html().then(m => L.setLanguageConfiguration('jsp', m.conf)).catch(() => {}));
  L.registerTokensProviderFactory('jsp', { create: () => html().then(({ language: h }) => {
    const code = { token: 'tag', next: '@jspCode', nextEmbedded: 'java' };
    // o texto solto do HTML ([^<]+) engoliria ${ e %>: para antes deles
    const root = h.tokenizer.root.map(r => String(r[0]) === '/[^<]+/' ? [/[^<$#%]+/] : r);
    return { ...h, tokenizer: { ...h.tokenizer,
      root: [
        [/<%--/, 'comment', '@jspComment'],
        [/(<%@)(\s*)([\w:-]+)/, ['tag', '', { token: 'keyword', next: '@jspDirective' }]],
        [/<%[!=]?/, code],
        [/%>/, 'tag'],
        [/[$#]\{/, 'keyword', '@el'],
        ...root, [/[$#%]/, ''],
      ],
      otherTag: [[/<%=?/, code], [/[$#]\{/, 'keyword', '@el'], ...h.tokenizer.otherTag],
      jspComment: [[/--%>/, 'comment', '@pop'], [/[^-]+/, 'comment'], [/./, 'comment']],
      jspDirective: [[/%>/, 'tag', '@pop'], [/[\w.-]+(?=\s*=)/, 'attribute.name'], [/=/, 'delimiter'], [/"[^"]*"|'[^']*'/, 'attribute.value'], [/\s+/, ''], [/./, '']],
      jspCode: [[/%>/, { token: '@rematch', next: '@pop', nextEmbedded: '@pop' }]],
      el: [[/\}/, 'keyword', '@pop'], [/"[^"]*"|'[^']*'/, 'string'], [/\b(?:empty|not|and|or|eq|ne|lt|gt|le|ge|div|mod|instanceof|true|false|null)\b/, 'keyword'], [/\d+(?:\.\d+)?/, 'number'], [/[A-Za-z_]\w*/, 'identifier'], [/[^}]/, 'delimiter']],
    } };
  }) });
}
// Gherkin (.feature do Cucumber, Behave, SpecFlow): palavras-chave em inglês, português e espanhol, as mesmas do
// lint (app/lychee/lint); tags, <colunas> dos Exemplos, tabelas e docstrings
function registerGherkin() {
  const L = monaco.languages;
  L.register({ id: 'gherkin', extensions: ['.feature', '.gherkin'], aliases: ['Gherkin', 'Cucumber'] });
  L.setLanguageConfiguration('gherkin', {
    comments: { lineComment: '#' },
    autoClosingPairs: [{ open: '"', close: '"' }, { open: "'", close: "'" }, { open: '<', close: '>' }, { open: '(', close: ')' }, { open: '[', close: ']' }, { open: '{', close: '}' }],
    surroundingPairs: [{ open: '"', close: '"' }, { open: '<', close: '>' }],
    folding: { offSide: true },
  });
  const heads = ['Feature', 'Business Need', 'Ability', 'Rule', 'Background', 'Scenario Outline', 'Scenario Template', 'Scenario', 'Example', 'Examples', 'Scenarios',
    'Funcionalidade', 'Característica', 'Caracteristica', 'Regra', 'Contexto', 'Cenário de Fundo', 'Cenario de Fundo', 'Fundo', 'Esquema do Cenário', 'Esquema do Cenario',
    'Delineação do Cenário', 'Delineacao do Cenario', 'Cenário', 'Cenario', 'Exemplos', 'Exemplo', 'Cenários', 'Cenarios',
    'Necesidad del negocio', 'Requisito', 'Regla de negocio', 'Regla', 'Antecedentes', 'Esquema del escenario', 'Escenario', 'Ejemplos', 'Ejemplo'];
  const steps = ['Given', 'When', 'Then', 'And', 'But', 'Dado', 'Dada', 'Dados', 'Dadas', 'Quando', 'Então', 'Entao', 'E', 'Mas', 'Cuando', 'Entonces', 'Y', 'Pero'];
  const alt = (w) => w.sort((a, b) => b.length - a.length).join('|');
  L.setMonarchTokensProvider('gherkin', {
    tokenizer: {
      root: [
        [/^\s*#\s*language\s*:.*$/, 'keyword'],
        [/^\s*#.*$/, 'comment'],
        [new RegExp(`^(\\s*)(${alt(heads)})(:)`), ['', 'keyword', 'delimiter']],
        [new RegExp(`^(\\s*)(${alt(steps)}|\\*)(?= )`), ['', 'type.identifier']],
        [/^\s*("""|```).*$/, 'string', '@doc'],
        [/@[^\s@#]+/, 'tag'],
        [/\|/, 'delimiter'],
        [/<[^<>\s][^<>]*>/, 's-typeParameter'], // a regra existe em todos os temas (semRules): itálico
        [/"(?:[^"\\]|\\.)*"/, 'string'],
        [/'(?:[^'\\]|\\.)*'/, 'string'],
        [/-?\b\d+(?:[.,]\d+)?\b/, 'number'],
        [/[^\s|<"'@\d-]+|./, ''],
      ],
      doc: [
        [/^\s*("""|```)\s*$/, 'string', '@pop'],
        [/<[^<>\s][^<>]*>/, 's-typeParameter'],
        [/[^<]+|</, 'string'],
      ],
    },
  });
}
