# Contribuindo com o BlueScreen

Obrigado pelo interesse. Correções, melhorias de usabilidade, suporte a mais linguagens e plugins são bem-vindos.

## Rodando em modo de desenvolvimento

Não precisa instalar nada: `montar.ps1` baixa o compilador do Lychee na versão certa e confere a soma.

```
powershell -File app\lychee\montar.ps1
app\target\lychee\bluescreen.exe C:\uma\pasta\de\projetos --web     # abre no navegador, bom para usar o DevTools
app\target\lychee\bluescreen.exe C:\uma\pasta\de\projetos           # na janela; --devtools libera o Inspecionar
```

A interface (`app/wwwroot`) não passa por build: edite o `.js` ou o `.css` e recarregue a página (`F5` recarrega o projeto; `Ctrl+R` no navegador recarrega a página). Só mudanças em `app/lychee` pedem compilar.

Para não mexer num BlueScreen aberto, use outra porta e outra pasta: `BLUESCREEN_PORT=4800` e `BLUESCREEN_HOME=C:\teste`.

## Onde mexer

| Quero mudar... | Onde |
|---|---|
| rotas, quem pode chamar o quê | `app/lychee/srv` |
| árvore, índice e busca | `app/lychee/work` |
| terminal (ConPTY) | `app/lychee/term` e `app/wwwroot/terminal.js` |
| servidores de linguagem e depuradores conhecidos | `app/lychee/lang` |
| análise e refatoração no editor | `app/wwwroot/lsp.js` |
| depurador | `app/wwwroot/debug.js` |
| janela, tela de boas-vindas | `app/lychee/janela`, `app/wwwroot/window.js` e `app/wwwroot/welcome.js` |
| build | `app/lychee/tasks` e `app/wwwroot/build.js` |
| automações | `app/lychee/automator` e `app/plugins/automator` |

Os outros pacotes estão em [docs/LYCHEE.md](docs/LYCHEE.md). Para suportar uma linguagem nova, quase sempre basta acrescentar o servidor (ou o depurador) à lista `TOOLS` de `app/lychee/lang/tools.lych` (e como instalar, a `RECIPES` de `recipes.lych`), com o comando e os argumentos. Depuradores precisam também da configuração de "depurar este arquivo" em `launchArgs` no `debug.js`.

## Antes de abrir um pull request

- `app\lychee\montar.ps1 -Testes` sem falhas.
- `node --check` nos `.js` que você mudou.
- Teste o que mudou no aplicativo de verdade, no tema escuro e no claro.
- Siga o estilo do código ao redor: comentários curtos em português explicando o porquê, nomes no mesmo padrão.
- Textos da interface em português, diretos, dizendo o que acontece ("Abrir com terminal", não "Prosseguir").
- O núcleo é só Lychee, sem bibliotecas de fora.
- Nada de dependências baixadas de CDN: o BlueScreen roda offline. Bibliotecas novas da interface vão para `app/wwwroot/vendor` com a licença junto, e entram em `THIRD-PARTY-NOTICES.md`.
- Só dependências com licença permissiva (MIT, Apache-2.0, BSD, Zlib, ISC, Unicode, OFL para fontes). Nada de GPL, LGPL ou AGPL: são incompatíveis com a licença do BlueScreen. MPL-2.0 só sem modificar os arquivos da biblioteca.

## Licença das contribuições

O BlueScreen não é software livre (veja [LICENSE](LICENSE)). Ao abrir um pull request você confirma que o código é seu e concede ao autor do projeto o direito de usá-lo, modificá-lo e distribuí-lo como parte do BlueScreen, sob esta ou outra licença (seção 3 da licença). O fork serve só para propor contribuições: não publique versões próprias do BlueScreen.

## Relatando um problema

Diga o que fez, o que esperava e o que aconteceu, com a versão do Windows e do BlueScreen. O log fica em `~/.bluescreen-lychee/bluescreen.log`.
