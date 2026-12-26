# Janela, cofre, captura, instalador e atualização em Lychee

Como estas partes funcionam, o que um atacante tentaria e onde isso é testado. O plano geral está em [LYCHEE.md](LYCHEE.md).

## Pacotes

| Pacote | O que é |
|---|---|
| [guarana](https://github.com/martindevbr/guarana) | a biblioteca da janela: WebView2 sem DLL ao lado, bandeja, caixas, seletores de arquivo, área de transferência, atalhos e "Abrir com", ícone e versão do programa. Fica em `lychee.mod`, na versão e com a soma de `lychee.lock` |
| `nativo/` | o que sobra de Windows só nosso: DPAPI, permissões de pastas, fotos da tela, som. Com `win/`, os únicos com `extern` |
| `rascunho/` | o que se digitou e ainda não foi salvo; as rotas ficam em `srv/drafts.lych`, a página em `wwwroot/rascunhos.js` |
| `janela/` | o que a janela da IDE, a do Estúdio e a de um documento fazem; sem WebView2, o navegador com o ícone na bandeja |
| `cofre/` | formato, valor, caixas e ações do cofre |
| `captura/` | telas, janelas e som por WebSocket |
| `origem/` | atualizar pelo repositório de que a instalação foi compilada |
| `atualizar/` | procurar, conferir, trocar e desfazer |
| `instalar/` | atalhos, "Abrir com", Configurações > Aplicativos, desinstalar |
| `ferramentas/` | programas de quem monta e publica: instalador, ícone e versão, assinatura |

**A regra das funções que o Windows chama.** Um erro dentro delas encerra a IDE. Por isso, no guarana, só enfileiram e respondem o que não pode esperar; quem decide é o laço da janela. As funções do Windows têm no código o nome dele (`SetWindowPos`), sem apelido.

**As caixas.** Quem abre uma descreve o que vai nela (`forms.Form` com as linhas em `parts`); medir, desenhar, rolar, Tab e Enter são iguais para todas, no `forms` do guarana.

Mensagens de outros programas trazem só um número, nunca um endereço.

## Montar e testar

```
app\lychee\montar.ps1 -Testes                                    roda os testes de cada pacote
app\lychee\montar.ps1 -Pacote -Versao 3.0.1 -Fonte f.json        pasta, zip e instalador em app\target\lychee\pacote
```

`BLUESCREEN_JANELA=fora` abre a janela fora da tela e sem foco. `lychee build app/lychee/tests/estacao.lych -o target/estacao.exe` monta quem roda um teste longe da pessoa: `target\estacao.exe --tela <comando>` numa área de trabalho só dele, onde as janelas aparecem sem ninguém ver, e `target\estacao.exe <comando>` numa estação à parte, com outra área de transferência e sem janelas à vista. Ela confere onde o programa ficou antes de abrir qualquer coisa. Os testes da janela são um programa, `tests/janela.lych`: `target\estacao.exe --tela target\janela.exe [partes de nomes]`; `cofre` e `credencial` copiam e colam, e só rodam sem `--tela`.

| Teste | O que cobre |
|---|---|
| `janela.lych`: uso | abrir, lembrar o lugar, segundo início, links, baixar, soltar arquivos, queda da página, Estúdio, bandeja, documento, sem WebView2 |
| `janela.lych`: tela | maximizar, tela cheia, minimizar, tela que sumiu, escolher pasta, 1.500 mensagens de lixo |
| `janela.lych`: lugar | tomar o lugar do antigo e devolver, com atalhos e registro de mentira; uma queda no meio |
| `janela.lych`: cofre, credencial | as caixas de verdade, a área de transferência e a memória do programa depois |
| `tests/ciclo_uso.mjs` | instalar, 8 pacotes que não podem entrar, 2 versões que não abrem, a boa com a janela em foco, desinstalar; roda na esteira, tarefa `ciclo` |
| `tests/caixas.py` | todas as caixas, em 4 escalas, 3 alturas de tela, clara e escura: botões inteiros e pintados, molduras iguais, Tab sempre à vista |
| `tests/meia_extracao.lych` | 60 quedas em instantes ao acaso enquanto se extrai |
| `tests/rascunhos_uso.mjs` | o texto volta depois de o programa ser morto digitando, com o arquivo mudado ou apagado por fora |
| `tests/gravacao_quedas.lych` | 500 mortes durante gravações: o arquivo está sempre inteiro |
| `janela.lych`: uma_so | dez inícios ao mesmo tempo: sobra um programa e uma janela |
| `tests/tecla_medir.mjs` | da tecla à tinta, com e sem guardar o texto |
| `janela.lych`: cedo | sair enquanto a página ainda carrega |
| `janela.lych`: navegador | o processo do navegador sai junto com a IDE |
| `janela.lych`: passeio | o caminho de quem usa, com fotos a 1100 e 390 |
| `tests/plantadas.lych` | DLLs com nome do Windows ao lado do instalador |
| `tests/captura_igual.mjs` | cada janela e a tela mostram o mesmo que no núcleo em Rust |
| `tests/captura_medir.mjs` | quadros por segundo e processador, contra o núcleo em Rust |
| `tests/estacao_test.lych` | a estação: outra tela, ambiente limpo, tudo acaba com ela |
| `tests/comparar_janela.lych`, `tests/seguranca.lych` | as rotas, contra o núcleo em Rust e contra pedidos hostis |

## Atualização

O pedido e a resposta são os do GitHub Releases. Onde procurar e a chave pública ficam em `atualizacao.json`, ao lado do programa; sem ele, a IDE diz que não tem de onde se atualizar.

1. A IDE baixa o pacote e confere a assinatura (ECDSA P-256 da versão com a soma SHA-256). Depois extrai em `.bs-update\novo`. Nada em uso muda.
2. Ao reiniciar (ou no próximo início), uma cópia da versão **antiga** espera a IDE sair, troca os arquivos e abre a nova.
3. A nova fica quando a página dela fala com o núcleo. Se ela cair ao abrir, ou se em 90 segundos a tela não responder, a cópia desfaz tudo e abre a antiga com o motivo num aviso. Não conta o tempo em que a página ainda pede arquivos nem aquele em que o PC está ocupado; aos 5 minutos acaba de qualquer jeito. Essa versão não é mais oferecida sozinha.
4. Uma queda ao baixar ou extrair não deixa nada dito "pronto": a versão nova nasce em `.bs-update\chegando` e só muda para `novo` inteira e conferida. A rede que cai é tentada de novo, de onde parou.
5. Uma queda no meio da troca se desfaz no próximo início, pelo plano gravado antes do primeiro arquivo sair do lugar. O `BlueScreen.exe` é trocado num passo só: sempre há um que abre.
6. A versão anterior fica em `.bs-update\antes` até a próxima.

Para publicar é preciso criar a chave uma vez (`ferramentas/assinar.lych chave <arquivo>`) e assinar cada zip (`... pacote <zip> <versão> <arquivo>`). Quem perde a chave não atualiza mais as instalações existentes: guarde uma cópia fora do PC.

## O que não foi salvo

Enquanto se digita, o texto vai para `<dados>\rascunhos`, no máximo cerca de um segundo depois. Ao abrir de novo, a aba volta com ele e a página diz o que voltou. Sair, fechar a aba ou desfazer até o que está no disco apaga o rascunho.

- Se o arquivo mudou por fora, as duas mudanças se juntam; na mesma linha, a página mostra as duas. Se ele foi apagado, a aba volta e salvar o recria.
- Limites: 8 MB por arquivo, 200 MB ao todo, 30 dias.
- **Os textos ficam legíveis no disco**, com a proteção da pasta do usuário. Por isso arquivos de senhas (`.env`, `*.pem`, `id_rsa*`…) nunca são guardados. A lista e a chave que desliga tudo estão em Configurações › Geral.

## A mudança do BlueScreen antigo (`mudanca/`)

Na primeira abertura, e depois em **Buscar em tudo › Trazer do BlueScreen antigo**, a pessoa escolhe o que copiar de `~/.bluescreen`. O lado antigo só é lido; pode ser repetida, e cada coisa diz se veio e, se não, por quê.

- **O que existe aqui fica.** Só entra o que falta, pelo nome ou pelo id. Recentes e fixados se juntam.
- **Segredos** (cofre, credenciais, dados de plugins) passam cifrados, como estão no arquivo. Do cofre e das credenciais se confere na memória que abrem nesta conta.
- **Plugins** com programa próprio só vêm ligados se estavam ligados lá e são, arquivo por arquivo, os da loja. A escolha é gravada antes de a pasta chegar.
- **Fluxos ligados vêm desligados**, para não rodarem nos dois; o botão "Ligar agora" os liga quando o antigo for fechado de vez. Um compromisso que roda um fluxo desligado espera do mesmo jeito.
- **Projetos recentes, teclas e painéis** estão no perfil do WebView2 antigo, num LevelDB que `leveldb.lych` lê sem abrir. Se não der para ler, é fechar o antigo e repetir.
- **Não vêm:** pastas de confiança (a pergunta volta), execuções no meio, os caches da loja e dos servidores de linguagem, e o registro.
- **O antigo aberto** é avisado antes de copiar (a janela dele segura `EBWebView\lockfile`, ou o programa dele está rodando). Quem o fecha é a pessoa.
- **Cópias grandes** (SDKs, dados, navegador dos fluxos) conferem o espaço antes, deixam 1 GB livre, dizem quanto falta e podem ser canceladas; o que ficou pela metade é apagado.
- **Testes:** "mudança" de `tests/pagina.lych`, com uma casa antiga inventada (`BLUESCREEN_IMPORT`, `BLUESCREEN_IMPORT_PAGE`, `BLUESCREEN_IMPORT_ORIGIN`).

## Tomar o lugar do BlueScreen antigo (`instalar/lugar.lych`)

Um botão em **Configurações › Sobre**, só numa instalação e quando há o antigo. A IDE sai, uma cópia do processo faz a troca e abre a IDE de novo:

- os atalhos `BlueScreen` do menu Iniciar, da área de trabalho e da barra de tarefas que abriam o antigo passam a abrir este (um com o mesmo nome para outro programa fica como está);
- "Abrir com", o nome em Configurações › Aplicativos e a porta 4747 (rede: 4748).

Antes de mudar, o que havia vai para `lugar.json` e `lugar\`. **A volta** está no mesmo lugar, em "Voltar ao BlueScreen antigo" no menu Iniciar e na desinstalação. Ela só desfaz o que ainda está como a troca deixou. Uma troca que parou no meio é desfeita no próximo início. A pasta e os dados do antigo não são tocados.

O navegador guarda a memória da página por endereço; a primeira janela no endereço novo (`?lembrar=1`) usa a cópia de `pagina.json`.

Se o antigo for aberto, ele retoma o "Abrir com" para si; este o toma de novo no início seguinte. Com este aberto na 4747, o antigo diz que a porta está ocupada.

## Chegar pela atualização do antigo (`instalar/chegada.lych`)

O atualizador da versão em Rust troca os arquivos da pasta dele pelos nossos e abre o nosso programa. A lista dele (`.bluescreen-files`) ao lado da nossa diz que a chegada não acabou:

1. Uma cópia à parte (`.bs-update\guarda`) pede ao antigo que saia e espera por ele.
2. Este programa herda a pasta, a porta, os atalhos e a entrada em Aplicativos, e abre em prova.
3. A página dá sinal de vida no primeiro pedido da sessão ou de `update/check`, o que chegar antes: a janela que ganha o foco ao abrir pergunta pela atualização antes de a página começar. Até 25/12 esse caso apagava a marca sem dar o sinal, e uma versão boa era desfeita.
4. Com o sinal, a versão fica. Sem ele em 90 s (contados como acima), a 2.6.3 é baixada, conferida pela soma que está no programa e posta de volta.

Os dados do antigo só são lidos. `tests/chegada.ps1` faz tudo isso no GitHub com o instalador publicado da 2.6.3; nunca rode numa máquina com dados de alguém.

**Limites.** A volta precisa da rede, porque o antigo apaga os arquivos dele antes de nos abrir. Se o nosso programa nem começa, ninguém desfaz: é o Setup da 2.6.3.

## Atualizar pelo repositório (`origem/`)

Quem instalou compilando do código tem `source.txt` e `local-build.txt` na pasta. A IDE compara `compilado.txt` com o ramo que o repositório segue, faz `git pull --ff-only --autostash`, compila com `montar.ps1 -Pacote -SoPasta` e passa a pasta à troca de sempre, com prova e volta. Se não compila, diz o motivo e nada muda. Este caminho não tem assinatura: roda o que está no repositório que a própria pessoa escolheu.

## Os arquivos da própria IDE

Configurações, plugins, fluxos, cofre e o resto passam por um lugar só, `base/keep.lych`: o texto novo nasce ao lado e troca o velho num passo, e a última versão inteira fica em `<nome>.antes`. Um arquivo estragado volta da cópia, o ruim fica ao lado como `.estragado-<data>`, e a pessoa é avisada. A troca usa `MoveFileEx`: com `ReplaceFile`, 14 de 250 mortes no meio deixaram o arquivo sem existir.

O cofre e as confianças não têm versão mais velha ao lado, e sim uma cópia igual: um segredo apagado não pode continuar no disco.

## Um programa por pasta de dados

Quem abre segura `<dados>\aberto.trava`; o Windows a solta quando ele sai, mesmo morto. Quem não consegue segurar pede ao primeiro que venha para a frente e sai. Enquanto o primeiro ainda abre, ou já fecha, o segundo espera: se ele sair, assume.

Um segundo início com uma pasta abre o projeto dela: na janela aberta, se ela está sem projeto, ou numa nova.

## Um segredo por início

Feito em `entry/`, `srv/gate.lych` e `wwwroot/door.js`: veja Segurança em [LYCHEE.md](LYCHEE.md). `janela/` recebe em `Options.url` um endereço que vale uma vez. Ao voltar de uma queda da página ela abre o mesmo endereço, e a página usa o segredo que tinha guardado.

## O que um atacante tentaria

### Uma página aberta no navegador

| Tentativa | O que acontece |
|---|---|
| Pedir ao cofre, à captura, à atualização ou mandar sair | o porteiro recusa pela origem; os WebSockets exigem origem |
| Ouvir pela rede os eventos de um plugin | o endereço tem uma chave de 160 bits que só serve à sessão e ao IP que a pediram; a cada 2 s o núcleo confere de novo a sessão e se o plugin ainda atende pela rede, e corta a corrente |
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
| Pedir o valor pela rota do cofre | recusado: só sai para o servidor de um plugin, com o token dele e com "pode ver" |
| Conseguir o valor por outro caminho | **possível, como na versão em Rust**: o script tem a origem da página, e a página tem terminal e automações. Pelo terminal ele decifra o arquivo; por um fluxo ele manda uma credencial para onde quiser. As caixas do cofre evitam o descuido, não um plugin mal-intencionado: só instale os de confiança |
| Passar-se por outro plugin para usar um segredo | **possível, como na versão em Rust**: todos os scripts são a mesma página. Por esta rota ele só vai aos sites liberados |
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

### Outra conta do mesmo PC

| Tentativa | O que acontece |
|---|---|
| Trocar o programa instalado em `D:\` | a pasta é fechada antes de receber arquivos: só o usuário, os administradores e o sistema mexem nela. **Era um furo real**: em `D:\` o Windows deixa todas as contas mexerem no que é novo |
| Trocar uma pasta de cima, com tudo dentro | o instalador recusa e diz qual é a pasta; também recusa disco sem permissões (pendrive) e pasta criada por outra conta |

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
- As caixas do cofre rolam em telas baixas, com os botões sempre à vista. Uma pergunta que não cabe na tela só aceita "sim" depois de se ver o fim dela.
- O WebView2 nasce com a entrada pela conta do Windows desligada, e só com a pasta de dados da IDE.
- As janelas que uma página abre fecham com a IDE, e o processo do navegador sai junto.
- Painéis do próprio Windows (Iniciar, avisos) não aparecem entre as janelas que se podem gravar.
- O instalador não escreve numa pasta com outras coisas, nem com o programa aberto.
