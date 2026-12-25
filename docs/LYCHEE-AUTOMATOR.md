# Automator e Agenda em Lychee

Etapa 5 do [plano](LYCHEE.md). O que a pessoa vê está em [AUTOMACOES.md](AUTOMACOES.md) e não muda.

## Como é feito

Pacote `app/lychee/automator`. A ponte com o servidor é `srv/flows.lych`.

- **Cada execução é um processo** (o mesmo programa com `--fluxo`). Um fluxo que falha, trava ou cai não leva a IDE junto, e **Parar** o encerra na hora com tudo o que ele abriu. O processo recebe o fluxo e uma senha que só vale para aquela execução, e conta cada passo ao núcleo por HTTP em 127.0.0.1.
- **O relógio só bate.** A thread da agenda faz um pedido a cada cinco segundos; a conta é feita no pedido, onde um erro não derruba nada.
- **O que tem de continuar depois do fluxo** (Abrir, Alarme sem espera, a janela do navegador) é aberto pelo núcleo: o que o processo do fluxo abre sai junto com ele.
- **O histórico tem arquivo próprio**, `automation-historico.txt` (uma execução por linha), ao lado do `automation.json`. O arquivo dos fluxos continua no formato de hoje; o histórico que vier dentro dele passa para o novo na primeira vez.

| Arquivos | O que são |
|---|---|
| `val`, `expr`, `when` | o dado que passa entre os nós, as expressões, datas e horários |
| `flow`, `check`, `catalog` | o fluxo e a conferência |
| `nos.txt`, `formas.json`, `dicas.json`, `tabelas.json`, `planilha.json` | o que a página mostra de cada nó; os campos de um fluxo gravado; as mensagens de ajuda; servidores, erros e nomes conhecidos; as partes fixas de um xlsx |
| `store`, `history`, `events`, `folders`, `creds` | o que fica em disco |
| `desk`, `start`, `inner`, `tick`, `hook`, `routes` | o lado do núcleo |
| `engine`, `run`, `loops` | o lado do fluxo |
| `nodes`, `nodes_*`, `sheets`, `mail`, `database`, `browser*`, `site`, `scripts/` | os nós |
| `plugins`, `recorder` | os nós que um plugin traz e a gravação de passos |
| `generate`, `secrets` | criar e ajustar com IA; senhas tiradas do pedido antes de ele sair do PC |
| `memory` | o que passa de uma execução para outra: o último valor visto e a falha de um fluxo |

**Um nó novo** são um trecho em `nos.txt` (nome, campos e só o que foge do costume; o formato está no alto do arquivo) e uma linha na tabela de `nodes.lych`: `"texto.novo": _novo,`. A função, `fn(Job) !Val`, recebe os parâmetros já resolvidos em `j.p` e devolve o valor, que sai em `out`; com duas saídas, devolve `way(sim, valor)`. Um nó de uma conta só cabe na própria linha: `"texto.novo": j => Txt(...),`.

## Estado

Os 119 nós do núcleo em Rust, os nós de plugins e dois que só existem aqui: **Quando um fluxo falhar** e **Mudou desde a última vez?**. Também funcionam criar, ajustar e escrever script com IA, testar um agente, o gravador, os seletores de arquivo e o exportar.

| Teste | O que confere |
|---|---|
| `tests/fluxos.lych` | os mesmos 119 fluxos nos dois núcleos: 106 iguais e 13 diferentes de propósito |
| `tests/ia.lych` | o pedido que cada núcleo manda à IA, letra por letra, e o que faz da resposta; o agente é de mentira |
| `tests/plugins.lych` | nós de plugin nos dois núcleos; o gravador, com o navegador sem janela |
| `tests/automacao.lych` | parar, fila, quedas, gatilhos, endpoint, segredos, pedidos hostis, memória e avisos de falha |
| `tests/de_verdade.lych` | PostgreSQL e SSH no WSL, HTTPS com certificado, os passos que esperam uma pessoa |
| `tests/pagina_automator.lych` | os nós novos e, com `AGENTE=<falso.exe>`, o Ajustar com IA pela página (teste "automator" de `pagina.lych`) |

O que mexe na tela, no som, na área de transferência ou em contas de fora só se confere com a pessoa: [TESTAR-COM-O-MARTIN.md](TESTAR-COM-O-MARTIN.md).

**Endpoint pela rede local.** Só chega o de um fluxo que diz aceitar a rede, pelo porteiro (`rede/`) e em HTTPS com o certificado do PC; nenhuma outra rota do Automator atende de longe. Ligar por aqui mantém o jeito em que a rede já está.

**Segredos.** `{{cred:nome}}` e `{{vault:nome}}` só valem escritos no próprio nó (`refs.lych`): num dado que chega são texto. Uma chamada com um segredo do Cofre é feita pelo núcleo, que confere o destino, não segue redirecionamento e tira o valor da resposta; o processo do fluxo não o vê. `tests/cofre_automator.lych` e `tests/credencial_uso.mjs` conferem isso e a janela de digitar.

`automation-memoria.json`, ao lado dos fluxos, guarda os valores do nó Mudou desde a última vez?. O valor novo só entra quando a execução termina bem: se o aviso não saiu, a mudança é avisada de novo na próxima.

## Diferente de propósito

| O quê | No Rust | Aqui |
|---|---|---|
| Ler arquivo que não é UTF-8 | acentos viram � | são lidos |
| Ler arquivo maior que o limite do nó | entrega texto vazio, calado | falha e diz o tamanho e o limite |
| Resposta HTTP curta em Latin-1 | acentos trocados | certos |
| Resposta de um endpoint com mais de 16.000 letras, ou com um campo `token` | sai do histórico: cortada e mascarada | chega inteira a quem chamou; no histórico continua cortada e mascarada |
| Token de uma chamada no endereço (`?token=`) ou num texto montado por um nó | fica no histórico | some do histórico |
| Resumir uma lista vazia | soma `-0.0` | soma `0.0` |
| Erro num script do PowerShell | o texto cru, com o endereço do arquivo temporário | a mensagem e a linha do script |
| Servidor desligado, ou que não responde | "não deu para falar com o endereço" | diz qual dos dois foi |
| Links quebrados | na ordem em que responderam | na ordem da página |
| Detalhe técnico de expressão regular e de JSON errados | em inglês | em português |
| Token do Dynatrace e do OpenRouter | do Cofre | do Cofre ou, se ele não o tem, da credencial do Automator com o mesmo nome |
| `{{cred:nome}}` que chega nos dados (o corpo de uma chamada, um arquivo) | **é trocado pela senha**: quem chama o endpoint a faz ser usada, e um nó que grava ou repassa o texto a entrega | é só texto; um script, um nó de plugin e o Testar site recusam |
| **Pasta** num nó que roda programa ou agente | roda em qualquer uma | só numa pasta em que a pessoa disse confiar, ao abri-la na IDE; sem isso o nó para e diz o que fazer. Sem Pasta, nada muda |
| Tentar como último nó de um laço ou de um fluxo chamado por outro | o resultado é o número de tentativas | o resultado é o que o trecho entregou |
| Banco de dados | SQL Server e ODBC | também PostgreSQL, direto, sem instalar driver; com o campo `tls` |
| Evento de um serviço de plugin sem nada ligado | só aparece no fim | aparece na hora |
| Parar enquanto o navegador ainda abre | o navegador fica | fecha também |
| Inteiro acima de 9.223.372.036.854.775.807 | exato até o dobro disso | vira decimal |

## Voltar ao núcleo em Rust

Os fluxos continuam valendo. O histórico feito aqui e a memória do nó Mudou desde a última vez? ficam nos arquivos deles, que o Rust não lê. Um fluxo com um dos dois nós novos, ou com PostgreSQL, não roda lá.

## Medidas

24/12/2026, com a máquina em uso por outros programas; `target/lab/medir.mjs`, medianas de 15 nos fluxos pequenos e uma rodada nos laços.

| | Rust | Lychee |
|---|---|---|
| Fluxo de 2 nós, do pedido até a página ver o fim | 40 ms | 29 ms |
| Endpoint HTTP, ida e volta | 102 ms | 29 ms |
| Laço de 100.000 voltas com 3 nós | 9,2 s | 1,5 s |
| Memória do núcleo depois dos fluxos pequenos (residente / privada) | 46 / 34 MB | 36 / **47 MB** |
| Memória de cada fluxo rodando | dentro do núcleo | 14 MB; 27 MB depois de 100.000 voltas |

A memória privada continua maior que a do Rust: o núcleo abre com 34 MB, e 27 deles são as 25 threads, a 1,1 MB cada. Do começo ao fim de um fluxo pequeno, sem contar a página, são cerca de 27 ms, e 18 deles são o Windows abrindo o processo; ler o catálogo leva 1. Um processo de reserva os evitaria, ao custo de uns 10 MB o tempo todo: não vale por 20 ms.
