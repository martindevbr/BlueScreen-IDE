# BlueScreen no celular

A IDE continua rodando no PC: o celular abre a interface dela pela rede local (`https://<ip-do-pc>:4791`, com PIN). O que muda é como ela chega ao celular:

| Aparelho | Como instala | O que é |
|---|---|---|
| iPhone e iPad | Safari › Compartilhar › **Adicionar à Tela de Início** | a própria interface, instalada como app (PWA): ícone, tela cheia, sem a barra do Safari |
| Android | **APK** baixado do próprio PC (ou do Release) | um app leve (155 KB) que acha o PC na rede, guarda o endereço e abre a IDE em tela cheia |
| Qualquer um | só abrir o endereço no navegador | o mesmo de sempre |

> A rede usa **HTTPS** com um certificado do próprio PC: na primeira vez o navegador avisa, e a pessoa compara a impressão com a das Configurações. O app do Android mostra a mesma impressão, guarda a que a pessoa aceitou e avisa se um dia ela mudar; o app da versão anterior só fala sem criptografia, e para ele existe **Sem criptografia, para o app antigo do Android**. No iPhone, o app da Tela de Início ainda não foi testado com esse certificado.

## Instalar

1. No PC: **Configurações** (engrenagem) › **Rede local** › ligue **Permitir acesso pela rede**.
2. Aponte a câmera do celular para o **QR code** que aparece ali. Ele abre `https://<ip-do-pc>:4791/instalar`, uma página que reconhece o aparelho:
   - **iPhone:** mostra os passos do "Adicionar à Tela de Início" (e avisa quando o link foi aberto dentro do Instagram, Gmail etc., que não instalam apps: aí é copiar e abrir no Safari).
   - **Android:** botão **Baixar o app**, servido pelo próprio PC, sem internet. Depois de instalado, **Já tenho o app: abrir este PC** abre direto nele (`bluescreen://abrir?url=...`).
3. Abra pelo ícone e digite o PIN.

### App Android

- **Escolher o PC:** os PCs já usados ficam no topo. **Na rede** lista quem está com a Rede local ligada: o anúncio UDP do BlueScreen (porta 4749) traz o nome do PC e o projeto aberto, e uma varredura da sub-rede do Wi-Fi cobre as redes que bloqueiam broadcast. A varredura procura na porta 4791 e na 4748, a da versão anterior, que continua valendo em quem se atualizou por cima dela.
- **Ao abrir pelo ícone**, ele volta direto para o último PC. Se o PC não responder, a tela de escolha aparece com o motivo.
- **Voltar:** o primeiro toque fecha o que estiver aberto na IDE (como `Esc`); o segundo, em até 2 s, volta à escolha do PC.
- **Arquivos:** enviar (seletor do Android) e baixar (vão para Downloads) funcionam, inclusive os relatórios gerados na hora pela página.
- Só aceita IP (o servidor recusa nomes como `meupc.local`). Procura primeiro com criptografia e pergunta antes de abrir um PC que fala sem ela; quem já falou com criptografia nunca volta a falar sem. Links para fora abrem no navegador do celular.

### iPhone

- O iOS guarda a sessão do app separada da do Safari: no primeiro uso pelo ícone, o PIN é pedido de novo.
- O ícone fica preso ao endereço do PC (IP e porta). Se o IP do PC mudar, instale de novo pelo QR code. Uma reserva de IP no roteador (DHCP fixo) evita isso.
- Notch, ilha e barra de gestos viram margem (CSS `env(safe-area-inset-*)` em `devices.css`), e a barra de status fica na cor da IDE.

## Esteira

O `.github/workflows/release.yml` publica tudo junto a cada push na `main` que mexe em `app/`, `assets/` ou `mobile/`:

```
versão ─┬─ Windows (testes, em 3 partes) ─┐
        ├─ Android (testes + lint + APK) ─┼─ pacote e Release
        └─ iOS (app instalável conferido) ┘
```

- **Windows:** `app/lychee/montar.ps1 -Testes`, com os pacotes divididos entre três máquinas.
- **Android:** testes da JVM, lint e `assembleRelease` com a versão do Release (`-PbsVersion`); a assinatura é conferida com o `apksigner`.
- **iOS:** não há o que compilar; `node mobile/ios/verificar-pwa.mjs` confere manifesto, ícones (o da Tela de Início sem transparência), as tags do Safari nas páginas, a rota `/instalar` e o QR code.
- **Pacote e Release:** o APK entra em `wwwroot/mobile/BlueScreen.apk` (é dali que a página `/instalar` entrega), e `montar.ps1 -Pacote` faz o instalador e o zip; saem também o `BlueScreen-X.Y.Z-android.apk`, cada um com `.sha256`.

O `.github/workflows/ci.yml` roda as mesmas conferências em PRs e branches, sem publicar, e deixa o APK de teste como artefato da execução.

### Assinatura do APK

O Android só atualiza um app por cima se a assinatura for a mesma. Crie a chave **uma vez** e guarde em lugar seguro (perder a chave obriga quem usa a desinstalar e instalar de novo):

```
keytool -genkeypair -v -keystore bluescreen.jks -alias bluescreen -keyalg RSA -keysize 4096 -validity 10000
```

No GitHub, em **Settings › Secrets and variables › Actions**, crie:

| Secret | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | o `.jks` em base64 (`[Convert]::ToBase64String([IO.File]::ReadAllBytes('bluescreen.jks'))`) |
| `ANDROID_KEYSTORE_PASSWORD` | senha do keystore |
| `ANDROID_KEY_ALIAS` | `bluescreen` |
| `ANDROID_KEY_PASSWORD` | senha da chave (se for a mesma do keystore, repita) |

Sem esses secrets, a esteira avisa e assina com uma chave de debug descartável: o APK instala, mas a versão seguinte não atualiza por cima.

## Compilar na máquina

Android (JDK 17+ e o SDK do Android; `ANDROID_HOME` apontando para ele):

```
cd mobile\android
gradlew testReleaseUnitTest lintRelease assembleRelease
```

Sem `BS_ANDROID_KEYSTORE` (e as senhas em `BS_ANDROID_KEYSTORE_PASSWORD`, `BS_ANDROID_KEY_ALIAS`, `BS_ANDROID_KEY_PASSWORD`), o APK sai com a chave de debug da máquina. A versão vem do `VERSION` em `app/lychee/main.lych`.

Para fazer um pacote da IDE com o APK dentro (a página `/instalar` passa a entregar ele):

```
powershell -File app\lychee\montar.ps1 -Pacote -Apk mobile\android\app\build\outputs\apk\release\app-release.apk
```

Testar no emulador: o PC aparece para ele como `10.0.2.2`. Digite `10.0.2.2:4791`.

| Arquivo | O que faz |
|---|---|
| `app/wwwroot/manifest.webmanifest`, `app/wwwroot/icons/` | app instalável (nome, cores, ícones) |
| `app/wwwroot/instalar.html` | página `/instalar` que o QR code abre |
| `app/wwwroot/qr.js` | gerador de QR code (sem biblioteca de fora) |
| `mobile/android/` | app Android (Java puro, sem AndroidX) |
| `mobile/ios/verificar-pwa.mjs` | conferência do app do iPhone na esteira |

## O que falta à Lychee para o app sair do Java

O app tem 766 linhas de Java (`MainActivity`, `Sonda`, `Enderecos`), que não devem crescer. `lychee build --target android` (docs/ANDROID.md da Lychee, 25/12/2026) já dá o APK assinado, o nome, o ícone, a cor, a página própria, o `localStorage` e o voltar dentro da página. Para trocar um pelo outro, precisaria de:

| # | O quê | Exatamente |
|---|---|---|
| 1 | **Certificado escolhido pela pessoa** | Um pedido HTTPS a um IP que devolve a impressão SHA-256 do certificado apresentado sem confiar nele, e outro que só fala se a impressão for a dada, conferida antes de qualquer byte do pedido sair. Hoje só servem certificados com autoridade |
| 2 | **Abrir a página de um servidor em tela cheia** | O app mostra `https://<ip>:4791/` na mesma janela, com a mesma regra do item 1 também para imagens, scripts e WebSocket; a página de fora não enxerga nada do app. Hoje um endereço de fora abre no navegador |
| 3 | **Um lugar só do app** | Guardar e apagar textos (PCs, impressões aceitas, último PC) que a página do servidor não lê. E os cookies do servidor, onde está a sessão do PIN, gravados no disco quando o app vai para trás. Nada disso no backup |
| 4 | **Pedidos do app sem CORS, e `http://`** | Procurar `GET /api/...` num IP da rede com prazo por pedido (1,2 a 2,5 s). O `http://` é só para PCs com a versão antiga: sem ele, ela fica de fora |
| 5 | **Achar o PC na rede** | Os IPv4 do aparelho; abrir TCP com prazo de 450 ms, 48 ao mesmo tempo; ouvir UDP na porta 4749 com a trava de multicast do Wi-Fi. Só a varredura já serve, mais devagar e sem o nome do PC |
| 6 | **Link que abre o app** | `bluescreen://abrir?url=...` declarado no `lychee.mod`; o endereço chega ao programa ao abrir e com o app já aberto |
| 7 | **Enviar e baixar arquivos** | `<input type=file>`, um ou vários; gravar em Downloads o que o servidor manda (com o cookie e a regra do item 1) e o que a página gera (`blob:` e `data:`), sem carregar tudo na memória no primeiro caso |
| 8 | **Voltar decidido pelo programa** | Com a página do servidor aberta, o voltar chega ao app, que manda `Esc` à página ou volta à escolha do PC |
| 9 | **Pequenos** | Margens das barras, do recorte e do teclado; girar sem recarregar; zoom do texto em 100%; um nome no `User-Agent`; saber que a página não abriu e por quê |
| 10 | **Para quem já tem o app** | O mesmo `id` (`io.github.martindevbr.bluescreen`), versão maior e a mesma chave de assinatura. A daqui é RSA num `.jks`; a da Lychee é P-256 em PEM: ela teria de aceitar a RSA, ou todos reinstalam |

Sem 1, 2, 3 e 7 o app perderia o que faz hoje; 5, 6 e 8 têm saída pior, mas têm.
