# Janela, cofre, captura, instalador e atualização em Lychee

Como estas partes funcionam, o que um atacante tentaria e onde isso é testado. O plano geral está em [LYCHEE.md](LYCHEE.md).

## Pacotes

| Pacote | O que é |
|---|---|
| `nativo/` | o que fala com o Windows nestas partes: janela, WebView2, bandeja, caixas, registro, DPAPI, fotos da tela, som, recursos do programa. Junto com `win/`, os únicos com `extern` |
| `janela/` | a janela da IDE, do Estúdio e de um documento; sem WebView2, o navegador com o ícone na bandeja |
| `cofre/` | formato, valor, caixas e ações do cofre |
| `captura/` | telas, janelas e som por WebSocket |
| `atualizar/` | procurar, conferir, trocar e desfazer |
| `instalar/` | atalhos, "Abrir com", Configurações > Aplicativos, desinstalar |
| `ferramentas/` | programas de quem monta e publica: instalador, ícone e versão, assinatura |

**A regra das funções que o Windows chama.** Um erro dentro delas encerra a IDE. Por isso só enfileiram (`nativo/fila.lych`) e respondem o que não pode esperar; quem decide é o laço da janela. Mensagens de outros programas trazem só um número, nunca um endereço.

## Montar e testar

```
app\lychee\montar.ps1 -Testes                                    compila e roda os testes de cada pacote
app\lychee\montar.ps1 -Pacote -Versao 3.0.1 -Fonte f.json        pasta, zip e instalador em app\target\lychee\pacote
```

`BLUESCREEN_JANELA=fora` abre a janela fora da tela e sem foco. `tests/estacao.py <comando>` roda um comando numa estação de janelas à parte: outra tela e outra área de transferência, sem tocar na de quem está no PC.

| Teste | O que cobre |
|---|---|
| `tests/janela_uso.mjs` | abrir, lembrar o lugar, segundo início, links, baixar, soltar arquivos, queda da página, Estúdio, bandeja, documento, sem WebView2 |
| `tests/janela_tela.mjs` | maximizar, tela cheia, minimizar, tela que sumiu, escolher pasta, 1.500 mensagens de lixo |
| `tests/cofre_uso.mjs` | as caixas de verdade, a área de transferência e a memória do programa depois |
| `tests/ciclo_uso.mjs` | instalar, 8 pacotes que não podem entrar, 2 versões que não abrem, a boa, desinstalar |
| `tests/plantadas.py` | DLLs com nome do Windows ao lado do instalador |
| `tests/captura_medir.mjs` | quadros por segundo e processador, contra o núcleo em Rust |
| `tests/comparar_janela.lych`, `tests/seguranca.lych` | as rotas, contra o núcleo em Rust e contra pedidos hostis |

## Atualização

O pedido e a resposta são os do GitHub Releases. Onde procurar e a chave pública ficam em `atualizacao.json`, ao lado do programa; sem ele, a IDE diz que não tem de onde se atualizar.

1. A IDE baixa o pacote e confere a assinatura (ECDSA P-256 da versão com a soma SHA-256). Depois extrai em `.bs-update\novo`. Nada em uso muda.
2. Ao reiniciar (ou no próximo início), uma cópia da versão **antiga** espera a IDE sair, troca os arquivos e abre a nova.
3. A nova fica quando a página dela fala com o núcleo. Se ela cair ao abrir, ou se em 90 segundos a tela não responder, a cópia desfaz tudo e abre a antiga com o motivo num aviso. Essa versão não é mais oferecida sozinha.
4. Uma queda no meio da troca se desfaz no próximo início, pelo plano gravado antes do primeiro arquivo sair do lugar. O `BlueScreen.exe` é trocado num passo só: sempre há um que abre.
5. A versão anterior fica em `.bs-update\antes` até a próxima.

Para publicar é preciso criar a chave uma vez (`ferramentas/assinar.lych chave <arquivo>`) e assinar cada zip (`... pacote <zip> <versão> <arquivo>`). Quem perde a chave não atualiza mais as instalações existentes: guarde uma cópia fora do PC.

## O que um atacante tentaria

### Uma página aberta no navegador

| Tentativa | O que acontece |
|---|---|
| Pedir ao cofre, à captura, à atualização ou mandar sair | o porteiro recusa pela origem; os WebSockets exigem origem |
| Deixar `dwmapi.dll` em Downloads à espera do instalador | não é carregada: o manifesto manda buscar as do Windows na pasta dele. **Era um furo real**, com 4 DLLs carregadas antes da correção |

### Um projeto hostil

| Tentativa | O que acontece |
|---|---|
| HTML da prévia abre abas sem parar | só com um clique da pessoa |
| Link `file:`, `ms-msdt:` ou outro esquema que abre programa | só `http`, `https` e `mailto` vão para fora |
| Prévia comanda a janela ou pede microfone | dentro de um iframe não há `ipc`; permissão só para a página da IDE |
| Mensagens e textos tortos para derrubar a IDE | 1.500 variações testadas; mensagem acima de 1 MB é ignorada |

### Um plugin hostil (roda na página da IDE)

| Tentativa | O que acontece |
|---|---|
| Ler o que se digita, ou apertar "Sim" | as caixas são do Windows, fora da página |
| Abrir a pergunta enquanto a pessoa digita, para a tecla aceitar | "Sim" dorme 1 segundo, não tem tecla de atalho, e Enter vale "Não" |
| Empurrar o destino para fora da caixa com um rótulo enorme, ou disfarçar letras | rótulos viram uma linha curta, sem letras invisíveis; sites só com letras comuns |
| Pedir `*.com` | recusado |
| Trocar algo entre a pergunta e a gravação | a trava do cofre só abre depois de gravar |
| Dizer que a senha é um campo aberto, para ela aparecer | o que já foi secreto não volta a aparecer |
| Passar-se por outro plugin para **usar** um segredo | **possível, como na versão em Rust**: todos os scripts são a mesma página. O valor não sai, e só vai aos sites liberados |
| Apagar segredos | **possível, como na versão em Rust**: apagar não pergunta |

### Um programa na mesma conta do Windows

| Tentativa | O que acontece |
|---|---|
| Decifrar `vault.json` | **possível**: o DPAPI protege contra outro usuário, outro PC e cópia do arquivo, não contra a própria conta |
| Apertar o botão da caixa mandando uma mensagem | **possível** depois de 1 segundo, pelo mesmo motivo |
| Ler a caixa de senha, ou fotografá-la | o Windows nega a leitura; a caixa não sai em fotos |
| Procurar o segredo na memória depois | não encontrado, nem um pedaço, depois de digitar e de colar. Ao **usar** o segredo ele vira texto e pode ficar na memória até ser reaproveitada |
| Histórico da área de transferência (Win+V) | **fica lá**: a IDE limpa a área atual, não o histórico |
| Trocar o pacote baixado | é conferido e extraído da memória, sem arquivo no meio |
| Trocar arquivos da instalação | **possível**: a pasta é do usuário, como em todo programa sem administrador |

### Quem controla o servidor das atualizações

| Tentativa | O que acontece |
|---|---|
| Trocar o pacote e a soma juntos | recusado: falta a assinatura. A versão em Rust confere só a soma, que vem do mesmo lugar |
| Oferecer como nova uma versão antiga com falha conhecida | recusado: a versão faz parte do que é assinado |
| Esconder que há versão nova | possível; a pessoa só não é avisada |

## O que mudou de propósito em relação ao Rust

- Nenhuma instância encerra outra. O mesmo programa com a mesma pasta de dados traz a janela para a frente; qualquer outro na porta dá um aviso. `/api/shutdown` responde 409.
- Os segredos são digitados sempre numa caixa do Windows, nunca num WebView: a página dele é outro processo, com memória própria.
- As quatro primeiras letras ficam legíveis no arquivo só quando são um prefixo de fábrica (`ghp_`), nunca de uma senha.
- A janela guardada numa tela que não existe mais volta para uma que existe.
- Uma página travada ou que caiu não prende a pessoa: ela volta sozinha, e sair funciona.
- O instalador não escreve numa pasta com outras coisas, nem com o programa aberto.
