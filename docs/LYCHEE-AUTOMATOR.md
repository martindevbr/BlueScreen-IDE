# Automator e Agenda em Lychee

Etapa 5 do [plano](LYCHEE.md). O que a pessoa vê está em [AUTOMACOES.md](AUTOMACOES.md) e não muda.

## Como é feito

Pacote `app/lychee/automator`. A ponte com o servidor é `srv/flows.lych`.

- **Cada execução é um processo** (o mesmo programa com `--fluxo`). Um fluxo que falha, trava ou cai não leva a IDE junto, e **Parar** o encerra na hora com tudo o que ele abriu. O processo recebe o fluxo e uma senha que só vale para aquela execução, e conta cada passo ao núcleo por HTTP em 127.0.0.1.
- **O relógio só bate.** A thread da agenda faz um pedido a cada cinco segundos; a conta é feita no pedido, onde um erro não derruba nada.
- **O que tem de continuar depois do fluxo** (Abrir, Alarme sem espera, a janela do navegador) é aberto pelo núcleo: o que o processo do fluxo abre sai junto com ele.
- **O histórico tem arquivo próprio**, `automation-historico.json`, ao lado do `automation.json`. O arquivo dos fluxos continua no formato de hoje; o histórico que vier dentro dele passa para o novo na primeira vez.

| Arquivos | O que são |
|---|---|
| `val`, `expr`, `when` | o dado que passa entre os nós, as expressões, datas e horários |
| `flow`, `check`, `catalog`, `catalogo/*.json` | o fluxo, a conferência e o que a página mostra de cada nó |
| `store`, `history`, `events`, `folders`, `creds` | o que fica em disco |
| `desk`, `start`, `inner`, `tick`, `hook`, `routes` | o lado do núcleo |
| `engine`, `run`, `loops` | o lado do fluxo |
| `nodes_*`, `sheets`, `mail`, `browser*`, `site`, `scripts/` | os nós |

**Um nó novo** são uma linha em `catalogo/<categoria>.json` (nome, campos, portas) e uma função `fn(Job) !Val`, posta na tabela do arquivo da categoria: `t["texto.novo"] = _novo`. Ela recebe os parâmetros já resolvidos em `j.p` e devolve `out(valor)`, ou `way(sim, valor)` para as duas saídas.

## Estado

Os 119 nós do núcleo têm código. Conferir com `tests/fluxos.lych` (os mesmos fluxos nos dois núcleos) e `tests/automacao.lych` (parar, fila, quedas, gatilhos, endpoint, segredos, pedidos hostis).

Nós que não foram rodados de verdade, porque mexeriam no PC ou em serviços de fora: Alarme, Abrir, Área de transferência, Capturar a tela, mandar para a Lixeira, Mensagem no Telegram e em canais, Dynatrace, OpenRouter, Certificado HTTPS, SSH com um servidor de verdade e Banco de dados com um banco de verdade. Pedir para você digitar e Esperar você continuar, do Navegador, também não.

Falta: digitar uma credencial (pede a janela, etapa 6), `{{vault:nome}}` (etapa 4), endpoint pela rede local (etapa 7), os seletores de arquivo e o exportar, criar e ajustar com IA, script com IA, testar um agente, o gravador e os nós de plugins. Uma notificação ou um lembrete da Agenda só vai para o registro até a janela existir.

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
| Token do Dynatrace e do OpenRouter | do Cofre | da credencial do Automator com o mesmo nome, até o Cofre existir |
| Inteiro acima de 9.223.372.036.854.775.807 | exato até o dobro disso | vira decimal |

## Para o Martin decidir

- **Tentar como último nó de um laço (ou de um fluxo chamado por outro).** O resultado que fica é o número de tentativas, não o que o trecho entregou. Parece um engano antigo, mas mudar alteraria fluxos de hoje, então ficou igual. O caso está em `tests/fluxos.json`, "laço que termina num Tentar".

## Medidas

24/12/2026, com a máquina em uso por outros programas; `target/lab/medir.mjs`, medianas de 15 nos fluxos pequenos e uma rodada nos laços.

| | Rust | Lychee |
|---|---|---|
| Fluxo de 2 nós, do pedido até a página ver o fim | 33 a 124 ms | 51 a 58 ms |
| Endpoint HTTP, ida e volta | 100 a 135 ms | 41 a 57 ms |
| Laço de 100.000 voltas com 3 nós | 10 a 30 s | 0,7 a 0,9 s |
| Memória do núcleo depois dos fluxos pequenos (residente / privada) | 27 / 11 MB | **21 / 30 MB** |
| Memória de cada fluxo rodando | dentro do núcleo | 11 MB; 25 MB depois de 100.000 voltas |

Com a máquina livre o Rust começa um fluxo pequeno mais depressa (33 contra 58 ms na primeira medida). Dos cerca de 28 ms daqui sem contar a página, 19 são o Windows abrindo o processo; ler o catálogo leva 1. Um processo de reserva os evitaria, ao custo de uns 10 MB o tempo todo: não vale por 20 ms.
