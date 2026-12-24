# Testar com o Martin

O que o Automator em Lychee tem pronto e nenhum teste fez de verdade, porque mexe na tela, no som, na área de transferência ou em serviços de fora. Um fluxo com **Iniciar manualmente** e o nó, **Executar**, e conferir. Use uma pasta de teste, não a de trabalho.

## Neste PC

| O que clicar | O que deve acontecer |
|---|---|
| **Alarme**, com som e mensagem, **Executar** | o cartão aparece no canto da tela e toca; **Parar** no cartão silencia e o fluxo segue |
| No Alarme, o botão de ouvir ao lado do som | toca o som escolhido, uma vez |
| **Abrir**, com `https://example.com`, e depois com a pasta de teste | abre o navegador e o Explorer, e os dois continuam abertos depois do fim do fluxo |
| **Área de transferência**, gravar "olá ção"; Ctrl+V no Bloco de Notas | sai "olá ção" |
| **Área de transferência**, ler, com um texto copiado antes | o texto copiado é a saída do nó |
| **Capturar a tela**, gravar na pasta de teste | um PNG da tela inteira, com os dois monitores se houver |
| **Copiar, mover ou excluir**, mandar para a Lixeira, com um arquivo de teste | o arquivo some da pasta e dá para restaurar pela Lixeira |
| Num campo de caminho, o botão da pasta; depois um de programa e um de salvar | a janela do Windows abre na frente, já na pasta do campo; Cancelar não muda nada |
| Menu do fluxo, **Exportar fluxo…** | a janela "Salvar como" sugere o nome do fluxo; o arquivo gravado entra de novo por **Importar** |
| No nó **Navegador**, **Gravar**: digite num campo, clique num botão, **Concluir** na barra | cada ação vira um passo, e o Edge fecha sozinho |
| **Navegador** à vista com o passo **Pedir para você digitar** | o Edge aparece, espera o que você digita, e o fluxo segue |
| **Navegador** à vista com **Esperar você continuar** | a barra **Continuar** aparece na página; ao clicar, o fluxo segue |
| **Navegador** com **Deixar aberto** no fim | o fluxo termina e a janela fica |

## Com contas suas

| O que clicar | O que deve acontecer |
|---|---|
| Agentes de IA, **Testar** no Codex e no Claude Code | responde "pronto" em alguns segundos |
| **Criar com IA**: "todo dia às 8 avise se example.com não responder" | um fluxo com Agenda, a verificação do site e um aviso, desligado, com o que falta preencher |
| Num Script PowerShell, **Escrever com IA** | o script entra no campo e o resumo aparece |
| **OpenRouter**, com a credencial `openrouter` | a resposta do modelo |
| **Mensagem no Telegram**, para uma conversa sua | a mensagem chega, com acentos |
| **Mensagem num canal** (Teams, Slack ou Discord), num canal de teste | a mensagem chega |
| **Dynatrace: problemas**, com a credencial `dynatrace` | a lista bate com a do site |
| **Enviar e-mail** pela sua conta, para você mesmo, com anexo | chega com o assunto e o nome do anexo certos |
| **Ler e-mails** da mesma conta | mostra o que chegou, sem marcar como lido |
| **SSH: rodar comando** com usuário e senha (com chave já foi testado) | o comando responde |
| **Banco de dados**, SQL Server, `select 1` (PostgreSQL já foi testado) | uma linha com o valor 1 |

## Quando a janela própria estiver pronta

| O que clicar | O que deve acontecer |
|---|---|
| **Notificação** | o aviso do Windows aparece; clicar nele traz o BlueScreen |
| Um compromisso na Agenda para daqui a 2 minutos | o lembrete aparece com a janela minimizada |
| Credenciais, **Digitar e guardar** | a janela pede a senha; ela não aparece na página nem no histórico |
