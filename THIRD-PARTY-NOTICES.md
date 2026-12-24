# Avisos de terceiros

O BlueScreen é software proprietário (veja [LICENSE](LICENSE)), mas inclui componentes de terceiros que continuam sob as licenças dos seus autores. A licença do BlueScreen não se aplica a eles nem limita os direitos que essas licenças concedem. Todas são permissivas e permitem o uso em software fechado, desde que os avisos de copyright e os textos das licenças acompanhem o programa — é para isso que este arquivo existe.

## Interface (`app/wwwroot/vendor`)

Distribuídos junto do aplicativo, sem modificação. O texto completo de cada licença fica ao lado dos arquivos.

| Componente | Versão | Licença | Autores | Texto da licença |
|---|---|---|---|---|
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | 0.52.2 | MIT | Microsoft Corporation | `app/wwwroot/vendor/monaco/LICENSE` |
| [xterm.js](https://github.com/xtermjs/xterm.js) e addons fit, unicode11, web-links | — | MIT | The xterm.js authors, SourceLair, Christopher Jeffrey | `app/wwwroot/vendor/xterm/LICENSE` |
| [marked](https://github.com/markedjs/marked) | 15.0.12 | MIT | Christopher Jeffrey, MarkedJS | `app/wwwroot/vendor/md/LICENSE-marked.md` |
| [DOMPurify](https://github.com/cure53/DOMPurify) | 3.2.6 | Apache-2.0 (escolhida entre Apache-2.0 e MPL-2.0) | Mario Heiderich, Cure53 | `app/wwwroot/vendor/md/LICENSE-dompurify` |
| [js-beautify](https://github.com/beautifier/js-beautify) | 1.15.4 | MIT | Einar Lielmanis, Liam Newman e colaboradores | `app/wwwroot/vendor/unminify/LICENSE-js-beautify` |
| [Acorn](https://github.com/acornjs/acorn) | 8.14.0 | MIT | Marijn Haverbeke, Ingvar Stepanyan e colaboradores | `app/wwwroot/vendor/unminify/LICENSE-acorn` |
| [astring](https://github.com/davidbonnet/astring) | 1.9.0 | MIT | David Bonnet | `app/wwwroot/vendor/unminify/LICENSE-astring` |
| [IBM Plex Sans](https://github.com/IBM/plex) | — | SIL Open Font License 1.1 | IBM Corp. | `app/wwwroot/vendor/fonts/LICENSE-ibm-plex-sans` |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) | — | SIL Open Font License 1.1 | The JetBrains Mono Project Authors | `app/wwwroot/vendor/fonts/LICENSE-jetbrains-mono` |

As fontes vão embutidas no aplicativo e não são vendidas separadamente, como a OFL exige.

## Janela (`app/lychee/nativo`)

`WebView2Loader.dll` 1.0.3800.47, da Microsoft Corporation, sem modificação e com a assinatura dela. Vem do pacote [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2), sob a licença BSD de 3 cláusulas do pacote. O texto da licença, copiado do pacote (também em `app/lychee/nativo/WebView2Loader.LICENSE.txt`, que vai junto do programa):

```
Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * The name of Microsoft Corporation, or the names of its contributors 
may not be used to endorse or promote products derived from this
software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Lychee (`BlueScreen.exe`)

O programa é escrito em [Lychee](https://github.com/martindevbr/lychee) 0.37.0, do mesmo autor, e leva dentro dele a parte da biblioteca da linguagem que usa:

```
MIT License

Copyright (c) 2026 Martin Hartfelder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Instalados pelo usuário

Servidores de linguagem, depuradores, JDKs, Git e outras ferramentas que o BlueScreen oferece instalar são baixados das fontes oficiais na máquina do usuário e não são redistribuídos pelo BlueScreen; cada um segue a própria licença. O WebView2 é o runtime da Microsoft já presente no Windows.
