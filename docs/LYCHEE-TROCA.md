# Trocar o BlueScreen em Rust pelo em Lychee

Situação em 25/12/2026. Os detalhes estão em [LYCHEE.md](LYCHEE.md) e [LYCHEE-JANELA.md](LYCHEE-JANELA.md).

**Ainda não junte este ramo ao `main`.** Um push lá publica uma versão, e o BlueScreen em Rust de cada usuário a oferece: um clique a instala por cima dele. O dia é o Martin quem marca.

## O que faz igual

As 116 rotas e os 4 WebSockets do núcleo em Rust, com a mesma tela: editor, busca, terminal, Git e SVN, linguagens, build e depurador, arquivos grandes, planilhas, plugins e loja, cofre, Automator e Agenda, janela, bandeja, "Abrir com", rede local, instalador. De 620 pedidos feitos aos dois, 573 têm a mesma resposta e 47 diferem de propósito.

## Em números

| | Rust | Lychee |
|---|---|---|
| Programa | 23,2 MB | **4,7 MB** |
| Instalado, com a página | 25 MB (README) | **21 MB** |
| Compilar do zero | 3 min 50 s | **menos de 1 s** |
| Do início até o núcleo atender | 31 a 47 ms | 28 a 46 ms |
| Memória do núcleo, parado | **3,2 MB** | 8,1 MB |
| Memória do núcleo, projeto de 10.000 arquivos em uso | **14 MB** | 17 MB |
| Abrir um projeto de 10.000 arquivos, repositório comum | 94 ms | 96 ms |
| O índice da busca, logo depois | 17 ms | **1 ms** |
| Abrir o mesmo dentro de um worktree do Git | **70 a 77 ms** | 126 a 134 ms |
| Resumo do Git e texto de 30 arquivos, repositório comum | **577 ms** | 637 ms |
| Busca que acha logo o bastante | 16 ms | **3 ms** |
| Busca num texto raro, o projeto inteiro | 183 ms | **160 ms** |
| Busca que para em 300 a 400 arquivos, com texto / com expressão | **12 / 12 ms** | 14 / 16 ms |
| Seis buscas juntas | 63 ms | **44 ms** |

Tempos: medianas de séries de 4 a 8 rodadas na noite de 25/12, os dois núcleos alternados, cada um recém-aberto. O PC não estava livre em todas: compare só dentro da linha. O worktree perde porque o atalho que poupa um `git config` por consulta (`vcs/plain.lych`) só vale para um repositório comum com a configuração que o próprio Git escreve; qualquer outro paga 17 ms por consulta. A janela (WebView2) gasta bem mais memória que o núcleo e é a mesma nos dois.

## O que faz melhor

- O texto que não foi salvo volta depois de uma queda.
- Pergunta antes de confiar numa pasta. Projeto não confiado não roda nada sozinho.
- Uma atualização que não abre se desfaz sozinha; o pacote tem de estar assinado. O Rust confere só a soma, que vem do mesmo lugar.
- Rede local com HTTPS. Outro programa ou site neste PC não usa a IDE sem o segredo dela.
- Dois salvamentos ao mesmo tempo: o segundo recebe um aviso em vez de apagar o primeiro.
- Automator: "Mudou desde a última vez?" e "Quando um fluxo falhar"; um laço de 100.000 voltas leva 1,5 s, contra 9,2 s.

## O que falta ou é diferente

P: uma mudança pequena. M: um pacote ou tela. G: várias partes.

| # | O quê | Quem sente | Tamanho |
|---|---|---|---|
| 1 | **Chegar pela atualização do antigo.** Feito, e passa no GitHub com o instalador da 2.6.3: fica no lugar dele, ou volta à 2.6.3. Os dois caminhos do antigo foram vistos: pelo repositório e pelos Releases, este com um api.github.com de mentira na máquina do teste | todos os que já usam | P |
| 2 | **Atualizar pelo repositório.** Feito, e passa no mesmo teste | quem instalou do código | feito |
| 3 | **App do Android.** Feito: HTTPS, com a impressão do certificado conferida pela pessoa; passa no emulador. Falta um celular de verdade e um segundo olhar no tratamento do certificado ([o que falta para sair do Java](CELULAR.md)) | quem usa pelo celular | P |
| 4 | **Atualização publicada.** A esteira não assina o zip nem põe `atualizacao.json` no pacote; sem isso a IDE diz que não tem de onde se atualizar | todos, a partir da segunda versão | P, depois da chave |
| 5 | 5 MB a mais de memória parado, 2 a 5 ms a mais em algumas buscas, 60 ms no resumo de 30 arquivos de uma vez e 55 ms ao abrir um worktree | ninguém nota | M |
| 6 | **Nunca rodaram com o programa de verdade:** os depuradores. SVN (com acentos), Maven, Gradle e os servidores de linguagem de TypeScript, Python (basedpyright e pylsp) e Go já passam na esteira, tarefa `programas`; os outros servidores, não | quem usa esses | P |
| 7 | **Nunca visto num aparelho:** celular e segundo PC, dois monitores com escalas diferentes, gravação com som tocando | quem usa esses | P, com o aparelho |
| 8 | Nós do Automator que mexem na tela ou pedem contas ([lista](TESTAR-COM-O-MARTIN.md)) | quem usa fluxos | P cada |
| 9 | **Os 24 plugins da loja.** Todos instalam, abrem as telas, abrem as configurações e saem sem um erro na página (esteira, tarefa `loja`). O uso de verdade dos que pedem conta ou aparelho (Teams, Spotify, gravação) não foi visto | quem usa esses | P |
| 10 | Nome "BlueScreen Lychee" e versão `3.0.0-lychee.1`, até a troca | todos | P |

Diferente de propósito: os dados ficam em `~/.bluescreen-lychee` e vêm do antigo por cópia, escolhida na primeira abertura; os fluxos ligados vêm desligados; a pergunta de confiança volta em cada pasta; o lint embutido lê o texto, sem árvore sintática, e na dúvida não acusa.

## O que só o Martin pode dar

1. **A chave das atualizações**, criada uma vez com `lychee run app/lychee/ferramentas/assinar.lych chave <arquivo>`, e uma cópia fora do PC. Quem a perde não atualiza mais ninguém.
2. **O endereço das atualizações.** O pronto para usar é o do GitHub Releases, como hoje.
3. **A segunda revisão do cofre**, antes de guardar segredos de verdade.
4. **O celular, o segundo PC e as contas** dos itens 7 e 8.
5. **O dia da troca:** juntar ao `main`. Até lá as duas versões convivem, e dá para experimentar esta ao lado e voltar.
6. Se quiser, um certificado de assinatura de código: sem ele o Windows mostra "fornecedor desconhecido" no instalador, como hoje.
