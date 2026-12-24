# BlueScreen em Lychee

Plano e estado da troca do BlueScreen inteiro (núcleo, página, plugins, janela, instalador e atualização) por uma versão escrita em Lychee, no ramo `lychee`. O `main` não é tocado: um push lá publica uma versão para os usuários.

## Regras da troca

1. **Primeiro o núcleo, atrás das mesmas rotas.** Os dois núcleos rodam lado a lado com a mesma página e são comparados pedido a pedido. É o que prova que nada se perdeu. O núcleo em Rust fica no ramo como referência até a última rota.
2. **O que é ruim não é levado.** Onde uma rota ou um formato é fraco, nasce o melhor, e o antigo fica só enquanto a página atual precisar dele.
3. **Os dados do usuário são lidos, nunca mudados.** Configurações, sessões, cofre e automações da versão atual são importados por leitura para a pasta da versão nova. Os arquivos antigos ficam como estavam, então dá para voltar à versão em Rust a qualquer momento.
4. **O que falta avisa.** Rota ainda não feita responde 501 com uma mensagem que a página mostra.

## Etapas

| Etapa | O que entra | O que já dá para usar depois dela |
|---|---|---|
| 1. Base | servidor, porteiro (Host, Origin, token), página, projetos, árvore, arquivos, busca, terminal, vigia, configurações | abrir um projeto, editar, salvar, buscar, usar o terminal |
| 2. Git e SVN | resumo, alterações, histórico, diff, blame, branches, commit, sincronizar | o painel Alterações inteiro |
| 3. Linguagens | LSP e DAP (ponte), lint, build e execução, dependências, SDKs | completar, erros ao vivo, compilar, depurar |
| 4. Plugins e cofre | servidores de plugin, dados, serviços, loja, cofre, importação do cofre antigo | os plugins atuais, sem mudança neles |
| 5. Automator | motor, agenda, nós, navegador, importação dos fluxos antigos | as automações de hoje |
| 6. Janela | janela própria com WebView2, bandeja, diálogos, captura, Estúdio, "Abrir com" | o aplicativo sem Edge por fora |
| 7. Rede local | PIN, sessões, descoberta, espelho, celular | celular e outro PC |
| 8. Instalador e atualização | instalador, troca do programa em uso, volta à versão anterior | distribuir a versão nova |
| 9. Página | partes de cálculo em WebAssembly; os arquivos grandes de JavaScript divididos por assunto | a mesma tela, mais rápida nos projetos grandes |
| 10. Plugins oficiais | os servidores e a parte de cálculo dos plugins em Lychee | um só conjunto de ferramentas para manter |

### A página (etapa 9)

O que ganha com Lychee em WebAssembly é cálculo sobre muito dado, sem tocar na tela: o filtro de "Buscar em tudo", o realce e a conversão de arquivos grandes, `unminify`, o índice de completar (`complete.js` e `complete-data.js`), o Markdown e o diff.

O que fica em JavaScript, com o motivo:

- **Monaco e xterm.js**: anos de trabalho em acessibilidade, teclado e IME; reescrever só traria perdas.
- **O código que mexe na tela** (painéis, menus, abas): cada chamada ao DOM atravessaria a fronteira do WebAssembly, mais lenta e mais comprida de escrever.
- **A API `bs` dos plugins**: plugins de terceiros são JavaScript e dependem dela.

### Os plugins (etapas 4 e 10)

O contrato (linha `BLUESCREEN-READY`, variáveis `BLUESCREEN_*`, rotas) não muda: um plugin de hoje roda nos dois núcleos. Depois o servidor do `unilint` passa a Lychee, como prova de que o contrato basta. `agenda`, `automator`, `runtimes` e `sheets` são telas em JavaScript e continuam assim; só os cálculos deles podem mudar.

## Melhorias

As dez que mais mudam o dia de quem usa, com o motivo e como se percebe.

1. **Nada se perde numa queda.** O texto não salvo é guardado na pasta da IDE enquanto se digita; hoje só existe na página. Vê-se: depois de uma queda de energia, a aba volta com o que estava escrito.
2. **Terminal que sobrevive ao recarregar.** O shell pertence ao núcleo, não à conexão. Vê-se: recarregar a página traz o terminal de volta com a saída.
3. **Salvar sem corrida.** A conferência "o arquivo mudou no disco?" e a troca do arquivo ficam seguidas no núcleo, uma gravação por vez no mesmo arquivo. Vê-se: o aviso de conflito aparece sempre, nunca uma gravação por cima.
4. **Atalho não escapa do projeto.** O caminho é conferido depois de resolver junções e links, não só pelo texto. Vê-se: um repositório baixado com um atalho para fora não faz a IDE gravar fora dele.
5. **Busca que mostra enquanto acha.** Hoje a resposta vem inteira, ou cortada aos 8 segundos. Vê-se: os primeiros resultados aparecem logo, e dá para cancelar.
6. **Índice que acompanha o disco.** O vigia atualiza o índice em vez de refazê-lo a cada 60 segundos. Vê-se: um arquivo recém-criado já é achado, e o projeto grande não engasga.
7. **Abrir mais rápido.** A página pede dezenas de arquivos soltos ao abrir; juntos e já comprimidos são um pedido. Vê-se: tempo até poder digitar.
8. **Atualização que volta atrás.** A versão anterior fica guardada, e se a nova não abrir ela volta sozinha. Vê-se: nunca se fica sem IDE.
9. **Menos memória parada.** Vê-se no Gerenciador de Tarefas com a IDE minimizada.
10. **Erro que diz o que fazer.** Toda falha chega como mensagem em português com o próximo passo; hoje algumas saem como o texto cru do sistema. Vê-se no aviso da tela.
