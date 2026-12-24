<p align="center"><img src="assets/hero.svg" alt="BlueScreen: leve como um editor, completa como uma IDE. 21 MB instalada, abre em 0,4 s, núcleo em Lychee." width="100%"></p>

<p align="center">
  <a href="https://github.com/martindevbr/BlueScreen-IDE/releases/latest"><img src="https://img.shields.io/github/v/release/martindevbr/BlueScreen-IDE?style=for-the-badge&label=vers%C3%A3o&color=2A6BFF&labelColor=0B1638" alt="Última versão"></a>
  <a href="https://github.com/martindevbr/BlueScreen-IDE/releases"><img src="https://img.shields.io/github/downloads/martindevbr/BlueScreen-IDE/total?style=for-the-badge&label=downloads&color=2A6BFF&labelColor=0B1638" alt="Downloads"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%C2%B7%2011-2A6BFF?style=for-the-badge&labelColor=0B1638" alt="Windows 10 e 11">
  <img src="https://img.shields.io/badge/n%C3%BAcleo-Lychee-2A6BFF?style=for-the-badge&labelColor=0B1638" alt="Núcleo em Lychee">
</p>

<p align="center">
  <a href="#estreia-em-30-segundos"><b>Baixar</b></a> ·
  <a href="#em-cena"><b>Ver em cena</b></a> ·
  <a href="docs/PLUGINS.md"><b>Criar plugins</b></a> ·
  <a href="https://github.com/martindevbr/BlueScreen-Plugins"><b>Loja</b></a> ·
  <a href="#ficha-técnica"><b>Ficha técnica</b></a>
</p>

<br>

<h3 align="center">Você dá dois cliques. Antes de soltar o mouse, ela já abriu.</h3>

<p align="center">
O BlueScreen é uma IDE para Windows que cabe em <b>21 MB</b> e abre em <b>0,4 s</b>.<br>
O núcleo é em Lychee, o editor é o Monaco, e a análise e a depuração de cada linguagem vêm das<br>
ferramentas oficiais (rust-analyzer, pyright, gopls, clangd, debugpy...), pelos mesmos protocolos do VS Code (LSP e DAP).
</p>

<br>

## Em cena

<table>
<tr><td width="88" align="center"><h3>01</h3></td><td>

### O editor que não faz você esperar

Abra a pasta e comece: cores, completar, ir para a definição, renomear em todos os arquivos, executar o `main` pelo ▶ da margem e depurar.
Na linha do cursor, quem mexeu por último e quando. Embaixo, o terminal de verdade: PowerShell, cmd, Git Bash ou WSL.

</td></tr>
</table>

<p align="center"><img src="docs/img/cena-editor.png" alt="O editor com um arquivo TypeScript aberto, a árvore do projeto e o terminal embaixo" width="100%"></p>

<table>
<tr><td width="88" align="center"><h3>02</h3></td><td>

### Git e SVN sem sair da tela

Marque os arquivos, escreva a mensagem e `Ctrl+Enter`. Troque de branch, traga e envie.
Na área grande, a linha do tempo de todos os repositórios da pasta: o último commit de cada um, quem mexeu, os arquivos mais mexidos e o que falta enviar ou baixar do origin.

</td></tr>
</table>

<p align="center"><img src="docs/img/cena-alteracoes.png" alt="O painel Alterações: commit à esquerda e a linha do tempo dos commits à direita" width="100%"></p>

<table>
<tr><td width="88" align="center"><h3>03</h3></td><td>

### Uma loja inteira de plugins

`Alt+7` abre o catálogo: gravador de reuniões com ata por IA, cliente HTTP, kit de QA, automações, temas.
Instala sem recarregar a janela. E, se o que você quer não existe, o [IAMaker](https://github.com/martindevbr/BlueScreen-Plugins/blob/main/plugins/iamaker/README.md) escreve o plugin enquanto você descreve.

</td></tr>
</table>

<p align="center"><img src="docs/img/cena-loja.png" alt="A loja de plugins, com o destaque e as fileiras de plugins" width="100%"></p>

<br>

## O elenco

| | |
|---|---|
| ⚡ **Leve de verdade** | 21 MB instalada, abre em 0,4 s. Para PC fraco, o **Modo leve** tira animações e desfoques. |
| 🧠 **Inteligente sem instalar nada** | Autocompletar em 14 linguagens e lint em 16, embutidos. Com o servidor da linguagem instalado, vale o dele. |
| ▶️ **Executar e depurar** | ▶ na margem de cada `main`, depurador com breakpoints condicionais, build para mais de 60 ferramentas. |
| 🌿 **Git e SVN** | Commit, branches, pull e push, diff lado a lado editável, histórico e linha do tempo de vários repositórios. |
| 🤖 **Automator** | Fluxos em nós que rodam na hora marcada, quando um arquivo muda ou quando chamam um endpoint. [Guia](docs/AUTOMACOES.md) |
| 🧩 **Plugins** | Uma pasta com `plugin.json` e `ui.js`. Loja, cofre de credenciais e API para tela, som e captura. [Guia](docs/PLUGINS.md) |
| 📊 **Arquivos de todo tamanho** | Logs e CSVs de vários GB abrem na hora; `.csv` e `.xlsx` viram planilha editável. |
| 📱 **No celular** | Abra a IDE do PC pelo celular, na rede local, com PIN. [Guia](docs/CELULAR.md) |

<br>

## Estreia em 30 segundos

Windows 10 ou 11, 64 bits, com o [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (já vem no Windows 11).

- **Setup:** baixe o `BlueScreen-Setup-X.Y.Z.exe` em [Releases](https://github.com/martindevbr/BlueScreen-IDE/releases/latest). Instala só para o seu usuário, sem administrador.
- **Zip:** baixe o `BlueScreen-X.Y.Z-windows-x64.zip`, extraia e rode `BlueScreen.exe`.
- **Do repositório:** dois cliques em `Instalar BlueScreen.cmd`. Ele baixa a última versão, confere o SHA-256 e abre o instalador. Com `"Instalar BlueScreen.cmd" compilar`, o instalador é feito com o código da pasta.

Para atualizar, rode o Setup novo por cima. A atualização pela própria IDE depende de o pacote ser assinado por quem publica ([como](docs/LYCHEE-JANELA.md)).

```
BlueScreen.exe C:\meus\projetos    # outra pasta de projetos
BlueScreen.exe --lan               # liga o acesso pela rede local (com PIN)
BlueScreen.exe --web               # abre no navegador em vez da janela
BlueScreen.exe --doc dados.xlsx    # só o documento, numa janela leve (.csv, .tsv, .xlsx)
```

<br>

## Ficha técnica

O manual inteiro, para abrir só o que interessa.

<details>
<summary><b>⌨️ Atalhos</b></summary>
<br>

| Atalho | O que faz |
|---|---|
| `Shift` `Shift` | buscar classes (também as das dependências: JDK, jars, crates, node_modules...), arquivos, texto e ações |
| `Ctrl+B` / `Ctrl`+clique | ir para a definição (inclusive em bibliotecas e no JDK, com código descompilado quando não há fonte) |
| `Alt+F7` | encontrar usos |
| `Shift+F6` | renomear em todos os arquivos |
| `Alt+Enter` | ações rápidas e refatorações |
| `Ctrl+Shift+F10` | executar o main mais perto do cursor (ou o arquivo aberto) |
| `Shift+F9` | depurar (`F8` passa, `F7` entra, `F9` continua) |
| `Ctrl+F8` | breakpoint (botão direito na margem: com condição) |
| `Ctrl+Alt+L` | lint do arquivo |
| `Alt+F12` | terminal |
| `Ctrl+Shift+V` | visualização de Markdown e HTML ao lado |
| `Ctrl+B` / `Ctrl+I` / `Ctrl+K` (num `.md`) | negrito, itálico e link; a barra em cima do texto tem o resto (títulos, listas, tarefa, citação, código, tabela) |
| `Alt+2` | alterações: locais, histórico (commit a commit com `Alt+PageUp`/`Alt+PageDown`) e Comparar duas versões; na área grande, a linha do tempo de todos os repositórios da pasta |
| `Alt+3` | o mesmo painel, já no histórico |
| `Alt+Shift+B` | quem mudou esta linha: o commit e o diff dela |
| `Ctrl+Alt+U` | arquivo minificado: alterna entre o original e o desminificado, na mesma posição |
| `Alt+6` / `Alt+7` | Build / Plugins |
| `Ctrl+,` | Configurações (a engrenagem do topo): salvamento automático, editor, aparência, teclas de atalho, rede local e terminal |
| `Ctrl+Alt+S` | Configurações, já em Aparência (temas, cores e fontes) |
| `F1` | Configurações, já em Teclas de atalho: a lista inteira, e um clique numa tecla troca ela |
| `Ctrl` + roda do mouse | tamanho da letra do código; sobre o terminal, só a do terminal (`Ctrl++`, `Ctrl+-` e `Ctrl+0` também) |

</details>

<details>
<summary><b>🗣️ Linguagens: análise, refatoração e depuração</b></summary>
<br>

Na primeira vez que você abre um arquivo de uma linguagem, a IDE procura o servidor dela no `PATH`. Se não achar, a status bar oferece instalar. Enquanto isso, o editor tem cores, completar por palavras e o lint embutido.

| Linguagem | Análise e refatoração | Depuração |
|---|---|---|
| Python | `npm i -g pyright` ou `pip install basedpyright` | `pip install debugpy` |
| Rust | `rustup component add rust-analyzer` | `winget install LLVM.LLVM` (lldb-dap) |
| Go | `go install golang.org/x/tools/gopls@latest` | `go install github.com/go-delve/delve/cmd/dlv@latest` |
| C e C++ | `winget install LLVM.LLVM` (clangd) | lldb-dap ou CodeLLDB |
| C# | `dotnet tool install -g csharp-ls` | `scoop install netcoredbg` |
| Java | Eclipse JDT LS (`jdtls`) | — |
| JavaScript e TypeScript | `npm i -g typescript typescript-language-server` | — |
| HTML, CSS, JSON, YAML, XML, Bash | `vscode-langservers-extracted`, `yaml-language-server`, LemMinX, `bash-language-server` | — |

Também funcionam com os servidores de PHP, Ruby, Lua, Kotlin, Dart e Zig (Intelephense, Ruby LSP, LuaLS, Kotlin LS, Dart, ZLS).

Outra ferramenta ou outro caminho: liste em `~/.bluescreen-lychee/tools.json`.

```json
[{ "id": "meu-ls", "kind": "lsp", "name": "Meu servidor", "langs": ["python"], "command": "C:\\ferramentas\\meu-ls.exe", "args": ["--stdio"] }]
```

</details>

<details>
<summary><b>📦 Tudo o que vem pronto</b></summary>
<br>

- **Automações e produtividade:** [Automator e Agenda](docs/AUTOMACOES.md). Monte fluxos em nós, no modelo do HexLab, com laços, tentativas e variáveis, um navegador que automatiza sites inteiros (com gravador de passos) e conexões por SSH, SFTP, e-mail, FTP, banco de dados e MQTT, que rodam quando você manda, na hora marcada, ao abrir a IDE ou quando um arquivo muda, ou quando chamam o endpoint do fluxo, com nós de arquivos, texto, imagem, áudio, vídeo, PowerShell, HTTP, segurança de endpoint, auditoria de sites, Dynatrace, agentes de IA e de sites (abrir, clicar, digitar, ler), e plugins podem acrescentar outros; receba lembretes pelo Windows, com os compromissos do Google Agenda e do Outlook junto dos seus (a Agenda lê o link ICS da agenda, só para leitura); peça ao Codex e ao Claude Code para revisar uma decisão; e compartilhe coleções de plugins com a equipe. Ao fechar a janela principal, a IDE continua na bandeja: **Sair do BlueScreen**, no ícone, encerra.

- **Git e SVN:** [alterações e histórico](docs/ALTERACOES.md) num painel só, diff lado a lado editável, marcas na margem. O **commit** sai dali mesmo: marque os arquivos, escreva a mensagem e `Ctrl+Enter`; no Git, troque ou crie a branch, traga e envie (pull e push) sem ir ao terminal. Uma pasta cheia de repositórios vira uma linha do tempo única, com o último commit de cada um e o que falta enviar ou baixar do origin.
- **Build:** o painel `Alt+6` (embaixo do editor, como o Terminal: tarefas à esquerda, saída à direita) reconhece Maven, Gradle, npm/Yarn/pnpm, Cargo, .NET, CMake, Go, Python (uv, Poetry...) e mais de 60 ferramentas, usando o wrapper do projeto (`mvnw`, `gradlew`).
- **Runtimes e executar o main:** ao abrir um arquivo, a IDE confere se o runtime da linguagem está instalado (JDK, Node.js, Python, Go, .NET, Rust, compilador C/C++, Ruby, PHP e mais 20) e se atende à versão que o projeto pede (`pom.xml`, `build.gradle`, `.nvmrc`, `go.mod`, `global.json`...). Se faltar, oferece baixar pela IDE, escolher outra versão, apontar uma pasta já instalada ou instalar com winget. Cada `main` (`public static void main`, `fun main`, `if __name__ == "__main__"`, `func main`, `fn main`, `static void Main`...) ganha um ▶ na margem, como no IntelliJ; scripts que rodam inteiros (Python, JavaScript, Shell, PowerShell, `.bat`, PHP, Lua, Perl, R, Ruby) e cada script do `package.json` também. Ele executa pelo Maven, Gradle, Cargo, dotnet ou direto, com entrada para o programa no console (plugin [`runtimes`](app/plugins/runtimes/README.md)).
- **Dependências:** se o `package.json`, o `requirements.txt`, o `.csproj` ou outro manifesto ainda não foi instalado, um aviso oferece o comando certo.
- **Autocompletar sem servidor de linguagem:** em Java, Kotlin, C#, Go, Rust, Python, PHP, Ruby, C, C++, SQL, Shell, PowerShell e Lua, a IDE entende o arquivo aberto (classes, métodos, variáveis visíveis no ponto e o tipo de cada uma) e sugere os membros certos depois do `.` (`System.out.` → `println`, `lista.get(0).` → métodos de `String`), com ranking parecido com o do IntelliJ (prefixo, "camel humps" `gN` → `getName`, proximidade e o que você escolheu antes). Tem live templates (`sout`, `psvm`, `fori`, `iter`, `main`, `iferr`...), postfix (`expr.sout`, `.var`, `.if`, `.for`, `.not`, `.null`), ajuda de parâmetros e import automático (Java, Python, Go). Com um servidor de linguagem instalado (jdtls, pyright, gopls...), valem as sugestões dele; o embutido entra quando ele não existe ou não responde. Em JS/TS, o editor já sabe os membros, e o embutido acrescenta templates e postfix.
- **Lint:** 80 formatos sem instalar nada (JSON, YAML, XML, CSS, SQL, Dockerfile...). Nas linguagens de programação valem o servidor de linguagem e as ferramentas instaladas (ESLint, Ruff...).
- **BDD e testes automatizados:** `.feature` do Cucumber, Behave e SpecFlow com cores e lint ao vivo (estrutura que o parser do Cucumber cobra, tabelas, docstrings, tags, colunas dos Exemplos, cenários repetidos ou vazios; palavras-chave em inglês, português e espanhol pelo `# language:`). Nos testes, teste focado esquecido (`it.only`, `fit`, `fdescribe`, RSpec `fit`) vira aviso com correção.
- **Terminal:** PowerShell, cmd, Git Bash, WSL e os prompts do Visual Studio; `arquivo:linha` na saída abre o arquivo.
- **Arquivos gigantes:** logs e CSVs de vários GB abrem na hora, com busca no arquivo inteiro.
- **IAMaker (`Alt+0`), plugins feitos conversando:** instalado pela **loja de plugins** (`Alt+7`), não vem mais junto com o BlueScreen. Numa janela do balão flutuante, você descreve o que quer e o Claude Code, o Gemini CLI ou o Codex CLI escreve o plugin, sem compilar. Ele aparece funcionando no lugar escolhido, sem recarregar a IDE. O nome é opcional (a IA escolhe), e ele também edita os plugins que já existem (plugin [`iamaker`](https://github.com/martindevbr/BlueScreen-Plugins/blob/main/plugins/iamaker/README.md)).
- **Tela dividida do seu jeito:** arraste a aba de qualquer painel (Terminal, Build, Depurar, Problemas, painéis de plugins), o topo de uma janela flutuante ou o cabeçalho do painel de arquivos para cima, para os lados ou para uma janela flutuante. Uma rosa de alvos mostra onde ele vai ficar, e a IDE lembra a arrumação.
- **QAutils (`Alt+9`), o kit do QA:** plugin [`qautils`](https://github.com/martindevbr/BlueScreen-Plugins/tree/main/plugins/qautils), instalado pela **loja de plugins** (`Alt+7`), com duas abas:
  - **Cenários (Gherkin/Cucumber):** painel por pasta e por chamado, nova feature no padrão do time, autocompletar com os passos do projeto, passo parecido, `Contexto` automático, execução manual (Passou/Falhou/Bloqueado, com a cor na margem do cenário) com evidências coladas, relatório de evidências (HTML) e casos de teste (CSV); em projetos automatizados, step definitions, F12, gerar a definição e ▶ executar.
  - **Quadro de execução (aba fixa do painel):** os cenários em colunas por status (arrastar o cartão muda o status), filtros por chamado, tag e pasta, cobertura com as piores primeiro, relatório e CSV do que está filtrado.
  - **Kit:** dados de teste com dígito válido (CPF, CNPJ, RG, PIS, CNH, título, Renavam, placa, CEP, celular, cartão de teste), massa de dados, validar documentos, valores limite, entradas especiais, JSON, Base64/URL/JWT, data e hora, texto com N caracteres, hash, regex, comparar textos, relatório de bug e ambientes.
- **Renomear arquivos e pastas:** botão direito › **Renomear…**, `F2` ou `Shift+F6` na árvore (ou no menu da aba). As abas abertas acompanham, e em Java/Kotlin a classe de mesmo nome é renomeada junto.
- **Planilhas:** `.csv` e `.xlsx` abrem numa tabela editável, com fórmulas e formatação (plugin [`sheets`](app/plugins/sheets/README.md)). No Windows, o BlueScreen aparece no **Abrir com** desses arquivos e abre só o documento, numa janela leve, sem mexer na IDE aberta (`BlueScreen.exe --doc arquivo.xlsx`). Para ser o programa padrão, marque "Sempre usar este aplicativo".
- **Mudanças feitas fora da IDE** (git pull, formatador, outro editor) entram na aba aberta; se você também mexeu, é feito merge de três vias.
- **Rede local:** em **Configurações › Rede local** (a engrenagem do topo), ligue o acesso: abre `https://<ip-do-pc>:4791` com PIN, para usar pelo celular. Um ponto na engrenagem e o endereço no rodapé avisam que a rede está ligada. Build, terminal, depurador e plugins só funcionam no próprio PC. Abra sempre pelo IP (um nome como `meupc.local` é recusado), e pela rede só os projetos dentro da pasta do BlueScreen aparecem. PIN errado demais trava o login por um tempo e, sem `BLUESCREEN_PIN`, troca o PIN; a sessão vale 24 h. O QR code dessa tela instala o BlueScreen no celular: no iPhone, como app da Tela de Início (Safari); no Android, o APK servido pelo próprio PC ([guia](docs/CELULAR.md)).
- **Modo leve:** em **Configurações › Geral › Desempenho**, para PC ou placa de vídeo fracos: sem animações, desfoques e sombras grandes (na IDE e nos plugins) e um editor mais simples. Desligado por padrão.
- **Aviso de log pesado:** quando um log da IDE, de um plugin ou do projeto passa de 1 MB, um aviso na barra de baixo oferece abrir, esvaziar deixando só o final ou parar de avisar.
- **Terminal executando algo:** fechar a aba (ou sair da IDE) pergunta antes de encerrar o que está rodando.

</details>

<details>
<summary><b>🧩 Plugins, cofre e loja</b></summary>
<br>

Um plugin é uma pasta em `app/plugins/<id>` ou `~/.bluescreen-lychee/plugins/<id>` com `plugin.json`, `ui.js` e, se precisar, um servidor próprio (um script Node.js, Python ou PowerShell, ou um programa em qualquer linguagem). Liga e desliga em `Alt+7`. Cada plugin tem uma pasta de dados própria, configurações declaradas no `plugin.json` e acesso a rodar programas e fazer HTTP pelo núcleo. Guia: [docs/PLUGINS.md](docs/PLUGINS.md).

**Cofre de credenciais** (chave na barra da esquerda, `Alt+8`): tokens (GitHub, OpenAI, Jira...) que você guarda uma vez e libera para os plugins que quiser. Ficam cifrados neste PC, e os plugins usam sem ver o valor, só nos sites e programas que você liberar. Cada liberação pede confirmação numa caixa do Windows. Detalhes: [docs/PLUGINS.md#cofre](docs/PLUGINS.md#cofre).

A **Loja de plugins** abre junto com o painel Plugins (`Alt+7`): é o catálogo do repositório [martindevbr/BlueScreen-Plugins](https://github.com/martindevbr/BlueScreen-Plugins), com busca, a página de cada plugin e instalação sem recarregar a janela. Cada cartão mostra quem publicou o plugin (o autor do primeiro commit), a última edição e o tamanho; depois de instalado, o espaço que ele ocupa no disco. Veja [Loja de plugins](docs/PLUGINS.md#loja-de-plugins).

</details>

<details>
<summary><b>🛠️ Compilar a partir do código</b></summary>
<br>

Não precisa instalar nada: o script baixa o compilador do [Lychee](https://github.com/martindevbr/lychee) na versão certa, confere a soma e o guarda em `app/target`. Na raiz:

```
start.bat C:\meus\projetos                         # compila e abre
powershell -File app\lychee\montar.ps1             # só compila: app\target\lychee\bluescreen.exe
powershell -File app\lychee\montar.ps1 -Testes     # os testes
powershell -File app\lychee\montar.ps1 -Pacote     # pasta, zip e instalador em app\target\lychee\pacote
powershell -File app\lychee\montar.ps1 -Servidor   # o servidor de plugins para equipes
```

A interface (`app/wwwroot`) não tem build: edite o `.js` ou `.css` e recarregue a página.

| Pasta | Conteúdo |
|---|---|
| `app/lychee` | núcleo, janela, instalador e servidor de plugins ([como é feito](docs/LYCHEE.md)) |
| `app/wwwroot` | interface |
| `app/plugins` | plugins que vêm junto |
| `app/sdk` | apoio para servidores de plugin em Node.js e Python |
| `mobile` | app do Android e a conferência do app do iPhone |

Cada push na `main` que mexe no app gera um Release `vX.Y.Z`. `X.Y` vem do `VERSION` em `app/lychee/main.lych`. Para um push não gerar versão, ponha `[skip release]` na mensagem do commit.

</details>

<details>
<summary><b>⚙️ Onde ficam as configurações</b></summary>
<br>

Em `~/.bluescreen-lychee/`: `tools.json` (ferramentas próprias), `plugins.json` (plugins ligados e servidores), `plugins/` (seus plugins), `plugin-data/` (dados de cada plugin), `vault.json` (o cofre, cifrado), `sdk/` (bibliotecas de apoio dos servidores em script) e `bluescreen.log`.

</details>

<br>

## Créditos

Copyright (c) 2025-2026 Martin Hartfelder. Código aberto para leitura, uso e contribuições, mas **não é software livre**: copiar, redistribuir ou usar comercialmente exige autorização por escrito. Plugins próprios podem usar a licença que o autor quiser. Termos em [LICENSE](LICENSE); componentes de terceiros em [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). Para contribuir, veja [CONTRIBUTING.md](CONTRIBUTING.md).

<p align="center"><br><img src="assets/bluescreen.png" width="44" alt=""></p>
