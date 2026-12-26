# BlueScreen em Lychee

Plano e estado da troca do BlueScreen inteiro (núcleo, página, plugins, janela, instalador e atualização) por uma versão escrita em Lychee, no ramo `lychee`. O `main` não é tocado: um push lá publica uma versão para os usuários.

## Regras da troca

1. **Primeiro o núcleo, atrás das mesmas rotas.** Os dois núcleos rodam lado a lado com a mesma página e são comparados pedido a pedido. É o que prova que nada se perdeu. O código em Rust saiu deste ramo em 24/12/2026: lê-se com `git show main:<caminho>`, e as comparações usam o programa já compilado.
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

O contrato (linha `BLUESCREEN-READY`, variáveis `BLUESCREEN_*`, rotas) não muda: um plugin de hoje roda nos dois núcleos. O `unilint` saiu: era um servidor em Rust; quem confere as linguagens dele agora é o próprio núcleo. `agenda`, `automator`, `runtimes` e `sheets` são telas em JavaScript e continuam assim; só os cálculos deles podem mudar.

## Inventário

O núcleo em Rust tem 23.633 linhas em 54 arquivos: 116 rotas HTTP, 4 WebSockets, a página, os scripts dos plugins e o preview. Não há uma lista de "métodos RPC": o `rpc.rs` é uma ponte que passa mensagens de LSP e DAP sem abrir o conteúdo.

Todas respondem no núcleo novo. O que ainda falta para trocar uma versão pela outra está em [LYCHEE-TROCA.md](LYCHEE-TROCA.md).

Coluna "Precisa": o que a parte pede da linguagem. "ok" quer dizer provado neste ramo.

| Parte | Rotas | Linhas em Rust | Precisa | Existe? | Estado |
|---|---|---|---|---|---|
| Porteiro, página, preview | `/`, `/plugins/*.js`, `/api/preview/*` | 578 | servidor HTTP, arquivo em pedaços | ok | pronto |
| Projetos e arquivos | `projects`, `project/*` (3), `tree`, `file`, `file/*` (5), `raw`, `preview` | 285 | arquivos com data exata, troca atômica, Lixeira, diálogo de pasta | ok, com `extern` | pronto |
| Índice, busca, visão geral | `index`, `search`, `overview` | 460 | threads, regex com `\b`, `(?i)` e Unicode | a regex da biblioteca não basta: `rx/` completa | pronto |
| Arquivos grandes | `big/*` (6) | 658 | ler trechos, estado comum | ok | pronto |
| Vigia | `watch` | 248 | `ReadDirectoryChangesW` numa thread | ok | pronto |
| Terminal | `terminal/shells`, `terminal/running`, WS `terminal/ws` | 261 | ConPTY, WebSocket binário | ok | pronto |
| Sistema | `session`, `config`, `settings`, `plugins`, `reveal`, `logs/*` (2), `ide/open`, `studio`, `activate`, `quit`, `shutdown` | 215 | pouco | ok | pronto |
| Git e SVN | `summary`, `changes`, `log`, `diff`, `blame`, `repos`, `timeline`, `vcs/*` (5) | 984 + 55 | rodar programas, várias saídas juntas | ok | pronto; o SVN só foi testado com um `svn` de mentira |
| Lint | `lint` | 1.636 | Unicode, threads com fim | ok | pronto: 80 formatos só pelo texto, ferramentas de 10 linguagens, gancho dos plugins |
| Build e execução | `build/*` (7) | 1.254 + 137 | ler a saída de um programa enquanto ele roda, escrever na entrada, encerrar a árvore | `win/child.lych`, sobre `proc_open` | pronto; Maven e Gradle de verdade não foram rodados |
| LSP e DAP | `rpc/tools`, `rpc/install`, WS `rpc/ws` | 426 + 281 | o mesmo, e uma conexão lida e escrita ao mesmo tempo | `win/child.lych`, `win/socket.lych` | pronto; de verdade rodou o servidor do TypeScript, os depuradores só o de mentira |
| Dependências e SDKs | `deps/*` (2), `sdk/*` (10) | 273 + 549 + 61 | baixar com andamento, soma, registro do Windows | ok | pronto; instalar só foi testado contra um servidor desta máquina |
| Serviços dos plugins | `plugin/*` (8), `plugins/*` (5), servidores | 1.621 + 204 + 115 | canos, HTTP sem seguir redirecionamento, resposta aos poucos | o cliente HTTP é nosso; os eventos chegam aos poucos, neste PC e pela rede (`plugins/stream.lych`) | pronto; os 24 plugins da loja instalam, abrem e saem sem erro (`tests/loja.lych`) |
| Cofre | `vault`, `vault/*` (2) | 992 | DPAPI, janela nativa para digitar | ok | pronto; falta uma segunda revisão antes de guardar segredos de verdade |
| Automator e Agenda | `automator/*` (17), `agents/clis`, `agenda/events` | 7.298 + 229 | agenda, planilhas, zip, CDP, imagem, som | quase tudo; imagem e som pelos programas do Windows e pelo FFmpeg | os 119 nós e mais dois, os de plugins, a agenda, a IA, o gravador e os gatilhos; falta o que está em [LYCHEE-AUTOMATOR.md](LYCHEE-AUTOMATOR.md) |
| Captura | `capture/sources`, WS `capture/ws` | 443 | GDI, WASAPI e WIC (COM) | ok | pronto |
| Rede local | `network`, `network/*` (3), `login`, WS `mirror/ws` | 143 + 43 | segunda porta com outras regras, TLS, UDP | um servidor por programa: a segunda porta é outro processo (`rede/gate.lych`); UDP em `win/udp.lych` | pronto; só foi testado em 127.0.0.1, sem celular nem segundo PC |
| Janela, bandeja, "Abrir com" | nenhuma | 384 + 166 + 74 | janela, WebView2, bandeja, registro | ok | pronto: [LYCHEE-JANELA.md](LYCHEE-JANELA.md) |
| Instalador e atualização | `update/*` (4) | 787 | baixar, conferir assinatura, trocar o programa em uso | ok | prontos; falta a chave e o endereço de quem publica |
| Servidor de plugins da equipe | programa à parte | 219 | HTTP | ok | pronto: [equipe/](../app/lychee/equipe/README.md) |
| Unilint | programa à parte | 2.100 | 16 gramáticas Tree-sitter (C) | não | trocado por `lint/code*.lych`: a mesma leitura por texto e por tabela para as 16, sem árvore de sintaxe |

### O que não vale portar

- **Compilar a si mesmo a partir do Git** (metade do `update.rs`): existe porque compilar era o jeito de distribuir. Com o pacote pronto de 1 MB, só baixar e trocar.
- **Tomar a porta de versões antigas em Node** e encerrar pelo PID (`main.rs`): ninguém mais tem essa versão. Fica só "já está aberto: traz para a frente".
- **Plugins aposentados** (`RETIRED_PLUGINS`) e a conversão deles: útil só para quem vem de versões velhas; o núcleo novo começa com a pasta limpa.
- **Os ramos para outros sistemas** (`cfg(not(windows))`): o programa só é distribuído para Windows.

A decisão é do Martin; até lá, essas partes ficam só marcadas.

## Como o núcleo novo é feito

`app/lychee/`, um pacote por responsabilidade. Compilar: `app/lychee/montar.ps1`; testar: `-Testes`. Rodando do repositório, a página usa os fontes soltos de `app/wwwroot`; o pacote (`-Pacote`) leva os mesmos arquivos juntos em três (`ferramentas/juntar.lych`). O compilador é baixado na versão e com a soma que estão em `compilador.ps1`.

| Pacote | O que é |
|---|---|
| `win/` | tudo que fala com o Windows (`extern`): arquivos, ConPTY, vigia, processos, COM, Explorer |
| `nativo/`, `janela/`, `cofre/`, `captura/`, `atualizar/`, `instalar/`, `ferramentas/` | tudo em volta da janela: [LYCHEE-JANELA.md](LYCHEE-JANELA.md). Só `win/` e `nativo/` usam `extern` |
| `base/` | caminhos, codificação, JSON, erros com código HTTP, datas, registro |
| `guard/` | segura um erro de programa na thread em que ele aconteceu e o registra |
| `hub/` | a única memória comum: textos com validade, contadores e filas de espera, numa thread só |
| `rx/` | expressões regulares para o que a biblioteca não faz |
| `work/` | modelo do projeto, árvore, índice, busca, visão geral |
| `big/`, `watch/`, `term/`, `vcs/` | arquivos grandes, vigia, terminal, Git e SVN |
| `tasks/`, `kits/` | build e execução (`systems.txt`, `run_file.txt`); SDKs, dependências (`needs.txt`), downloads |
| `lang/` | servidores de linguagem e depuradores: achar, instalar, ligar à página |
| `lint/` | conferência de arquivos: `formats.txt` diz o formato de cada extensão, um arquivo por família de regras; `code.lych` (com `code_text`, `code_tongues`, `code_habits`, `code_asks` e `code_measure`; `code_quiet` lê os comentários que calam uma regra só) confere 16 linguagens de programação só pelo texto e na dúvida cala |
| `plugins/` | manifesto, servidores, ganchos, dados e segredos, programas e HTTP, loja |
| `automator/` | fluxos, nós, agenda e credenciais ([LYCHEE-AUTOMATOR.md](LYCHEE-AUTOMATOR.md)) |
| `equipe/` | o servidor de plugins da equipe, um programa à parte |
| `entry/`, `trust/` | quem pode falar com o núcleo; em que pastas a pessoa confia |
| `srv/` | porteiro e rotas |
| `tests/` | comparação dos dois núcleos, pedidos hostis e a página no navegador (veja Testes) |
| `provas/` | provas de coisas difíceis para as próximas etapas |

Duas regras que a linguagem impõe:

- **Nenhuma thread começa sem proteção.** Um erro dentro de um pedido vira um 500; numa thread solta, encerraria o programa. A função que vai para `spawn` põe o trabalho em `guard.safe("o que é", () => ...)` e, se ele falhar, avisa quem espera: fecha o canal ou manda a resposta de falha. O erro fica em `bluescreen.log` com os lugares do código, sem os valores. Quem guarda algo comum (`hub/`, a vigia, as execuções) protege cada recado, e segue com o próximo.
- **Threads não dividem memória.** O que passa de uma para outra é copiado. Valor grande vai como um texto só, já pronto.

## Segurança

Três regras, cada uma num lugar só:

- **Quem fala com o núcleo (`entry/`, `srv/gate.lych`).** A cada início nasce um segredo, e todo pedido à API e todo WebSocket precisa dele. A página o recebe ao abrir por um endereço que vale uma vez, guarda-o para a origem dela e o manda num cabeçalho, ou no subprotocolo de um WebSocket (`wwwroot/door.js`); imagens e scripts levam no endereço uma chave que só lê arquivos; os servidores de plugin e os testes, num cabeçalho; um segundo BlueScreen, por um cano com nome, onde o Windows diz que programa está do outro lado. Além do segredo, o endereço e a origem do pedido são conferidos como antes. Só o endpoint do Automator dispensa o segredo, porque existe para outros programas chamarem. Nenhum site põe a IDE numa moldura.
- **O que roda num projeto (`trust/`, `srv/trust.lych`).** Uma pasta nova abre só para edição, e a IDE pergunta se a pessoa confia nela. Até o sim, nada da pasta roda: nem Git, nem servidores de linguagem, ferramentas ou tarefas. A resposta vale para o repositório inteiro e fica na pasta da IDE (`pastas.json`). O que nasce na IDE já é de confiança.
- **Git só com configuração conhecida (`vcs/tame.lych`).** As consultas que a IDE faz sozinha seguem a configuração da pessoa, não a do projeto. A do projeto inteira vale no que a pessoa manda fazer: commit, trocar de branch, enviar.
- **A rede local (`rede/`, `srv/network.lych`).** Desligada a cada início (`--lan` liga). Quem atende a rede é outro processo, com certificado próprio, e o núcleo continua só em `127.0.0.1`. O PIN vale para um aparelho e troca depois de usado; cinco erros fecham a entrada por um tempo. A sessão fica presa ao endereço de quem entrou, dura 24 h e o PC a encerra na hora, com o espelho. O que um aparelho alcança está na tabela de rotas (`srv/routes.lych`): sem nada escrito na coluna da rede, a rota é só do PC. Os caminhos são conferidos em `rede/allow.lych`. Ele pode ler, buscar e gravar dentro da pasta do BlueScreen. Terminal, build, commit, excluir, cofre, Automator e configurações ficam no PC; dos plugins, só os que dizem `"lan": true`. O certificado é feito pelo próprio PC, então o navegador avisa na primeira vez: a impressão mostrada nas Configurações é o que se compara. Sem criptografia só escolhendo, e aí quem está na mesma rede lê tudo o que passa.

O que isso não segura: um programa que já roda como a mesma pessoa pode ler a memória da IDE, e um [plugin](PLUGINS.md#o-que-um-plugin-pode) pode tudo o que ela pode. O segredo não é um cookie porque os de `127.0.0.1` vão para todas as portas: assim, outro servidor local aberto no mesmo navegador não recebe nada.

## Testes

- **Dentro dos pacotes:** `app/lychee/montar.ps1 -Testes`.
- **Os dois núcleos, pedido a pedido:** `lychee run app/lychee/tests/comparar.lych --rust <bluescreen.exe em Rust> --lychee <lychee.exe>`. Sobe os dois, cria um projeto de exemplo para cada um (com um remoto do Git que é outra pasta e um `svn` de mentira), compara e encerra só o que subiu.
- **Pedidos hostis:** `lychee run app/lychee/tests/seguranca.lych <porta> <pasta>`.
- **A rede local:** `node app/lychee/tests/rede.mjs <porta>` sobe o próprio núcleo e faz de aparelho hostil; a página num aparelho é o teste "rede" de `pagina.lych`.
- **A página de verdade:** `lychee build app/lychee/tests/pagina.lych -o target/pagina.exe` e `target\estacao.exe target\pagina.exe [partes de nomes]` (a estação de janelas à parte, de `tests/estacao.lych`). Um navegador escondido só, com o [Longan](https://github.com/martindevbr/longan): cada teste tem o próprio núcleo, a própria pasta e a própria página, quatro ao mesmo tempo (portas 4840 a 4847). O que falha deixa um print em `target/shots`. Um teste novo é uma função em `pagina_*.lych` e uma linha em `pagina.lych`; nunca `sleep`, sempre esperar pelo que se quer ver.
- **Memória e tempos com 10.000 arquivos:** `lychee run app/lychee/tests/medir.lych --rust <bluescreen.exe em Rust>`.
- **Falsos avisos da conferência:** `lychee run app/lychee/tests/varrer_lint.lych <pasta de código bom>`.

Os dois recebem de `tests/falsos/` um servidor de linguagem, um depurador, nove plugins e uma loja de mentira. Nada vai à internet. O que um teste abre fecha com ele, também quando falha (`tests/limpo.lych`), um navegador de cada vez; o que ele exclui some só dentro da pasta dele (`BLUESCREEN_SEM_LIXEIRA`). Quem abre um núcleo para testar passa a chave como argumento (`tests/chave.lych`).

**Nunca abra o núcleo em Rust direto.** Antes de ocupar a porta ele manda `/api/shutdown` a quem estiver nela, e sem `BLUESCREEN_PORT` a porta é a 4747: a da IDE que a pessoa está usando, com o que ainda não foi salvo. Só por `tests/nucleos.lych` (o `comparar` e o `medir`) ou pelo `rust-teste.py`, que recusam outras portas e pastas. Portas de teste: 4800 a 4829 para Git, build, linguagens e plugins; 4830 a 4859 para a janela; 4860 a 4899 para o Automator. Uma instância se encerra pelo número do processo que se abriu, nunca pelo nome nem por quem está numa porta.

## Medidas

24/12/2026, na máquina do Martin em uso por outros programas. Cada valor é a mediana de 7 pedidos numa conexão aberta; projeto de 10.000 arquivos (98 MB) e um registro de 200 MB (2,85 milhões de linhas). Repetidas três vezes; a máquina teve paradas de segundos que atingiram os dois núcleos, e essas rodadas ficaram de fora.

| | Rust | Lychee |
|---|---|---|
| Programa | 23,2 MB | 4,7 MB, com o Automator |
| Compilar o núcleo do zero | 3 min 50 s | 0,7 s |
| Do início até atender | 31 a 47 ms | 28 a 46 ms |
| Memória parado (privada) | 3 MB | 8 MB (eram 30) |
| Memória com o projeto de 10.000 arquivos, depois de índice, buscas e 30 arquivos (privada) | 11 MB | 18 MB (eram 130) |
| Índice, lendo o disco | 101 a 124 ms | **129 a 146 ms** |
| Índice guardado | 8 a 11 ms | 2 ms |
| Pico da memória no mesmo uso | 19 MB | não medido de novo (eram 212) |
| Busca de texto raro | 149 a 370 ms | 149 a 151 ms |
| Busca de texto comum | 24 a 67 ms | 5 ms |
| Busca com regex | 151 a 175 ms | 151 a 203 ms |
| 200 MB: primeiras linhas / índice pronto | 1 / 67 ms | 1 / 48 ms |
| 200 MB: buscar texto / regex | 155 a 205 / 164 ms | **213 a 217** / 201 ms |
| 200 MB: salvar uma linha mudada | 1 ms (mesmo tamanho) a 212 ms | **221 ms**, sempre com arquivo novo e troca |
| 16 gravações ao mesmo tempo, todas com a mesma versão lida | aceita 14 a 16: a última vence | aceita 1, as outras recebem o conflito |

O tempo até a página estar pronta (0,4 a 1,4 s) é quase todo do navegador e igual nos dois.

A memória foi medida com `tests/medir.lych` (a do Lychee em 25/12, com a 0.44.0; os outros valores são da etapa 1). O que baixou: o servidor HTTP da linguagem começa com quatro threads em vez de doze, a lista de arquivos mora num arquivo, a varredura do disco roda numa thread que acaba (é só aí que a memória volta ao Windows) e há uma busca por vez. O pico que `medir` mostra soma os processos do Git que o núcleo abre, uns 25 MB cada; o do núcleo sozinho não está medido.

Comparação de respostas (`tests/comparar.lych`): 620 pedidos, execuções e conversas; 573 iguais, 47 diferentes de propósito, cada um com o motivo ao lado. `tests/seguranca.lych`: 71 pedidos hostis, todos recusados.

## Riscos

1. **O que `guard` não segura:** falta de memória, um erro dentro de uma DLL e as threads da própria biblioteca. O que uma thread permanente usava na hora do erro só volta ao Windows quando ela acaba.
2. **Memória.** Cada thread do servidor guarda até 64 MB do que já usou. As partes grandes foram para threads que acabam; parado, o núcleo novo gasta 8 MB contra 3 do Rust.
3. **`localStorage`.** Abas, projeto atual e tamanhos de painel vivem no navegador, presos ao endereço e ao perfil. A versão nova só os encontra se usar a mesma porta e a mesma pasta do WebView2 da atual; senão é preciso exportá-los pela versão antiga.
4. **Defender.** Um programa novo e sem assinatura pode ser barrado. Nenhum aviso até aqui.
5. **Automator.** Cada fluxo roda num processo próprio, então o risco 1 não vale para ele. O que ainda não foi rodado de verdade está em [LYCHEE-AUTOMATOR.md](LYCHEE-AUTOMATOR.md).

## Melhorias

As dez que mais mudam o dia de quem usa, com o motivo e como se percebe.

1. **Nada se perde numa queda.** O texto não salvo é guardado na pasta da IDE enquanto se digita; no Rust só existia na página. Já feito, também para os arquivos da própria IDE: veja "O que não foi salvo" em [LYCHEE-JANELA.md](LYCHEE-JANELA.md). Vê-se: depois de uma queda de energia, a aba volta com o que estava escrito.
2. **Terminal que sobrevive ao recarregar.** O shell pertence ao núcleo, não à conexão. Já feito: cada um tem uma thread (`term/rooms.lych`) que guarda o último 1 MB da saída; fechar a aba encerra o shell, e um que ficou sem página e sem nada rodando fecha em 10 minutos. Vê-se: recarregar a página traz o terminal de volta com a saída.
3. **Salvar sem corrida.** A conferência "o arquivo mudou no disco?" e a troca do arquivo ficam seguidas no núcleo, uma gravação por vez no mesmo arquivo. Já feito. Vê-se: o aviso de conflito aparece sempre, nunca uma gravação por cima.
4. **Projeto desconhecido não roda nada sozinho.** Abrir um repositório baixado hoje já pode iniciar servidores de linguagem e tarefas dele. Vê-se: na primeira vez a IDE pergunta se a pasta é de confiança; até lá, só edita.
5. **Busca que mostra enquanto acha.** A resposta vinha inteira, ou cortada aos 8 segundos. Já feito na IDE (`/api/search/ws`, até 60 segundos); pela rede continua como era. Vê-se: os primeiros resultados aparecem logo, e dá para cancelar.
6. **Índice que acompanha o disco.** A lista vale enquanto a vigia não vê arquivo novo, apagado ou renomeado, e aí é refeita na hora do pedido, em vez de a cada 60 segundos. Já feito. Vê-se: um arquivo recém-criado já é achado, e o projeto grande não engasga.
7. **Abrir mais rápido.** A página pede dezenas de arquivos soltos ao abrir; juntos e já comprimidos são um pedido. Vê-se: tempo até poder digitar.
8. **Atualização que volta atrás.** A versão anterior fica guardada, e se a nova não abrir ela volta sozinha. Já feito. Vê-se: nunca se fica sem IDE.
9. **Menos memória parada.** Vê-se no Gerenciador de Tarefas com a IDE minimizada.
10. **Erro que diz o que fazer.** Toda falha chega como mensagem em português com o próximo passo; hoje algumas saem como o texto cru do sistema. Vê-se no aviso da tela.

## Tamanho do código

26/12/2026, contra o Rust da 2.6.3. Sem testes, comentários e linhas vazias; tokens de o200k. As bibliotecas ficam de fora nos dois (no Rust, os crates; aqui, guarana, que tem as janelas do Windows).

| Parte | Rust, linhas | Lychee, linhas | Rust, tokens | Lychee, tokens | |
|---|---|---|---|---|---|
| Automator | 6360 | 6340 | 143206 | 96356 | 67% |
| Lint | 2791 | 4123 | 59045 | 58504 | 99% |
| Plugins e loja | 1551 | 2022 | 26046 | 23778 | 91% |
| Cofre | 961 | 1014 | 16533 | 12384 | 75% |
| SDKs e dependências | 703 | 797 | 12742 | 11094 | 87% |
| Git e SVN | 797 | 771 | 14368 | 11268 | 78% |
| Build | 912 | 782 | 18403 | 9933 | 54% |
| Projeto, arquivos, busca, vigia | 799 | 1406 | 14406 | 16448 | 114% |
| Arquivos grandes | 434 | 564 | 6984 | 6069 | 87% |
| Terminal | 232 | 386 | 4520 | 4184 | 93% |
| Linguagens e depuradores | 346 | 547 | 7519 | 6131 | 82% |
| Rede local | 154 | 622 | 2524 | 7331 | 290% |
| Janela, bandeja, captura | 935 | 903 | 14145 | 12227 | 86% |
| Instalar e atualizar | 788 | 1131 | 14020 | 13963 | 100% |
| Servidor e rotas | 731 | 2554 | 13339 | 32690 | 245% |
| Base e chamadas ao Windows | 242 | 1781 | 3894 | 21161 | 543% |
| Servidor de plugins da equipe | 184 | 196 | 3535 | 2643 | 75% |
| **Soma** | 18920 | 25939 | 375229 | 346164 | **92%** |
| Só aqui: mudança, rascunhos, confiança, ferramentas de publicar | | 939 | | 11674 | |

São 37% mais linhas e 8% menos tokens: as linhas do Rust são mais compridas. As partes não se separam igual nos dois; no Rust, muitas rotas moram junto do assunto delas, e aqui em `srv/`. A rede local tem o que o Rust não tem: HTTPS, impressão do certificado e o porteiro num processo à parte.

Onde sobra texto por falta de algo na linguagem: as chamadas ao Windows (`win/`), tirar e conferir os campos dos pedidos (`srv/`) e a segunda máquina de expressões regulares (`rx/`). Os exemplos estão na lista de faltas da Lychee.
