package io.github.martindevbr.bluescreen;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Insets;
import android.net.Uri;
import android.net.http.SslCertificate;
import android.net.http.SslError;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * O BlueScreen no Android: uma tela de conexão (assets/conectar.html) e, depois de escolher o PC, a própria IDE do
 * PC (https://ip:4791) em tela cheia. Nada da IDE roda no celular: o app guarda os PCs, acha o BlueScreen na rede
 * (anúncio UDP 4749 do pacote rede, e uma varredura da sub-rede como reserva) e cuida do que o navegador comum não faz
 * bem: tela cheia com as barras do sistema, voltar, arquivos para enviar e baixar e o link bluescreen://abrir.
 */
public class MainActivity extends Activity {
    static final String CONECTAR = "file:///android_asset/conectar.html";
    static final int FUNDO = 0xFF0F1A2E;
    static final int ESCOLHER_ARQUIVO = 7;
    static final int ANUNCIO = 4749;

    WebView web;
    SharedPreferences prefs;
    /** PC aberto agora ("https://ip:porta"), ou null na tela de conexão */
    volatile String servidor;
    volatile boolean naConexao = true;
    /** o PC achado que espera a pessoa conferir a impressão (ou aceitar ir sem criptografia) */
    volatile Sonda.Achado pendente;
    ValueCallback<Uri[]> arquivos;
    long voltouEm;
    final ExecutorService fila = Executors.newCachedThreadPool();

    @Override
    protected void onCreate(Bundle salvo) {
        super.onCreate(salvo);
        prefs = getSharedPreferences("bluescreen", MODE_PRIVATE);
        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(FUNDO);
        web = new WebView(this);
        web.setBackgroundColor(FUNDO);
        raiz.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(raiz);

        // Android 11+: a página vai até as bordas, e as barras do sistema, o recorte da câmera e o teclado viram
        // margem (no Android 15+ isso é obrigatório; o adjustResize sozinho não encolhe mais a tela com o teclado)
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            raiz.setOnApplyWindowInsetsListener((v, ins) -> {
                Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100); // a fonte grande do sistema não desmonta a IDE (ela tem o próprio zoom)
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " BlueScreenApp/" + versao());
        CookieManager.getInstance().setAcceptCookie(true);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web.addJavascriptInterface(new Ponte(), "BSApp");
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Chrome());
        web.setDownloadListener(this::baixar);

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::voltar);
        }

        if (!abrirDoLink(getIntent())) {
            // abrir pelo ícone: volta direto para o último PC (se ele não responder, a tela de conexão aparece com o erro)
            String ultimo = prefs.getString("ultimo", null);
            if (ultimo != null) voltarA(ultimo); else conectar(null);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        abrirDoLink(intent);
    }

    /** bluescreen://abrir?url=https://192.168.0.10:4791 */
    boolean abrirDoLink(Intent it) {
        Uri d = it == null ? null : it.getData();
        if (d == null || !"bluescreen".equals(d.getScheme())) return false;
        String u = Enderecos.normalizar(d.getQueryParameter("url"));
        if (u == null) { conectar("O link não tem um endereço de PC válido."); return true; }
        voltarA(u);
        return true;
    }

    // ---------- o certificado de cada PC ----------
    /** a impressão aceita para esta origem, ou null */
    String aceita(String origem) {
        try { return new JSONObject(prefs.getString("impressoes", "{}")).optString(origem, null); } catch (Exception e) { return null; }
    }

    synchronized void aceitar(String origem, String impressao) {
        try {
            JSONObject o = new JSONObject(prefs.getString("impressoes", "{}"));
            if (impressao == null) o.remove(origem); else o.put(origem, impressao);
            prefs.edit().putString("impressoes", o.toString()).apply();
        } catch (Exception ignored) { }
    }

    /** Um PC conhecido abre direto; de um endereço ainda sem impressão aceita, procura-se antes o que responde lá. */
    void voltarA(String origem) {
        if (origem.startsWith("https://") && aceita(origem) != null) { abrir(origem); return; }
        conectar(null);
        ligar(origem);
    }

    /** Acha o BlueScreen em `bruto` e o abre, ou pergunta à pessoa se é mesmo ele. */
    void ligar(String bruto) {
        pendente = null;
        fila.execute(() -> {
            for (String url : Enderecos.candidatos(bruto)) {
                // quem já falou com criptografia não volta a falar sem ela
                if (url.startsWith("http://") && aceita(url.replace("http://", "https://")) != null) continue;
                Sonda.Achado a = Sonda.testar(url, 2500);
                if (a == null) continue;
                boolean conhecido = a.impressao.isEmpty() ? guardado(url) : a.impressao.equals(aceita(url));
                if (conhecido) { runOnUiThread(() -> abrir(url)); return; }
                pendente = a;
                js("window.bsPendente && bsPendente()");
                return;
            }
            String url = Enderecos.normalizar(bruto);
            runOnUiThread(() -> conectar(semResposta(url, "sem resposta")));
        });
    }

    boolean guardado(String url) {
        JSONArray l = guardados();
        for (int i = 0; i < l.length(); i++) { JSONObject o = l.optJSONObject(i); if (o != null && url.equals(o.optString("url"))) return true; }
        return false;
    }

    static String semResposta(String url, String porque) {
        return "Não deu para abrir " + (url == null ? "o PC" : url.replaceFirst("^https?://", "")) + " (" + porque + "). Confira se o PC está ligado, na mesma rede Wi-Fi e com a Rede local ligada no BlueScreen.";
    }

    void abrir(String origem) {
        servidor = origem;
        naConexao = false;
        lembrar(origem, null, null);
        prefs.edit().putString("ultimo", origem).apply();
        web.loadUrl(origem + "/");
    }

    void conectar(String erro) {
        servidor = null;
        naConexao = true;
        web.loadUrl(CONECTAR + (erro == null ? "" : "#erro=" + Uri.encode(erro)));
    }

    // ---------- PCs guardados ----------
    synchronized JSONArray guardados() {
        try { return new JSONArray(prefs.getString("pcs", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    /** guarda o PC no topo da lista (nome do PC e projeto vêm do anúncio, quando houver) */
    synchronized void lembrar(String url, String nome, String projeto) {
        JSONArray velha = guardados(), nova = new JSONArray();
        try {
            JSONObject atual = new JSONObject().put("url", url).put("em", System.currentTimeMillis());
            for (int i = 0; i < velha.length(); i++) {
                JSONObject o = velha.getJSONObject(i);
                if (url.equals(o.optString("url"))) { atual.put("nome", o.optString("nome", "")); atual.put("projeto", o.optString("projeto", "")); }
            }
            if (nome != null && !nome.isEmpty()) atual.put("nome", nome);
            if (projeto != null) atual.put("projeto", projeto);
            nova.put(atual);
            for (int i = 0; i < velha.length() && nova.length() < 8; i++) {
                JSONObject o = velha.getJSONObject(i);
                if (!url.equals(o.optString("url"))) nova.put(o);
            }
        } catch (Exception ignored) { }
        prefs.edit().putString("pcs", nova.toString()).apply();
    }

    synchronized void esquecer(String url) {
        JSONArray velha = guardados(), nova = new JSONArray();
        for (int i = 0; i < velha.length(); i++) { JSONObject o = velha.optJSONObject(i); if (o != null && !url.equals(o.optString("url"))) nova.put(o); }
        aceitar(url, null);
        SharedPreferences.Editor e = prefs.edit().putString("pcs", nova.toString());
        if (url.equals(prefs.getString("ultimo", null))) e.remove("ultimo");
        e.apply();
    }

    // ---------- achar o BlueScreen na rede ----------
    /** Escuta o anúncio por UDP e, ao mesmo tempo, testa as portas do BlueScreen em cada IP da sub-rede do Wi-Fi. */
    void procurar() {
        final Set<String> vistos = Collections.synchronizedSet(new HashSet<>());
        fila.execute(() -> {
            ExecutorService sonda = Executors.newFixedThreadPool(48);
            WifiManager.MulticastLock trava = null;
            try {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
                if (wm != null) { trava = wm.createMulticastLock("bluescreen"); trava.setReferenceCounted(false); trava.acquire(); }
            } catch (Exception ignored) { }
            for (String ip : sub_redes()) {
                String base = ip.substring(0, ip.lastIndexOf('.') + 1);
                for (int n = 1; n <= 254; n++) {
                    String alvo = base + n;
                    if (alvo.equals(ip)) continue;
                    sonda.execute(() -> testar(alvo, vistos));
                }
            }
            ouvirAnuncio(vistos, 4000);
            sonda.shutdown();
            try { sonda.awaitTermination(8, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            if (trava != null) try { trava.release(); } catch (Exception ignored) { }
            js("window.bsFim && bsFim()");
        });
    }

    static java.util.List<String> sub_redes() {
        java.util.List<String> r = new java.util.ArrayList<>();
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                for (InetAddress a : Collections.list(nif.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) r.add(a.getHostAddress());
                }
            }
        } catch (Exception ignored) { }
        return r;
    }

    void ouvirAnuncio(Set<String> vistos, long ms) {
        try (DatagramSocket sock = new DatagramSocket(null)) {
            sock.setReuseAddress(true);
            sock.setBroadcast(true);
            sock.bind(new InetSocketAddress(ANUNCIO));
            sock.setSoTimeout(400);
            byte[] buf = new byte[8192];
            long fim = System.currentTimeMillis() + ms;
            while (System.currentTimeMillis() < fim) {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                try { sock.receive(p); } catch (java.net.SocketTimeoutException t) { continue; }
                try {
                    JSONObject o = new JSONObject(new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8));
                    if (!"bluescreen".equals(o.optString("bs"))) continue;
                    String url = Enderecos.normalizar((o.optBoolean("tls") ? "https://" : "http://") + p.getAddress().getHostAddress() + ":" + o.optInt("port", Enderecos.PORTA_ANTIGA));
                    if (url != null) achou(url, o.optString("host", ""), o.isNull("project") ? "" : o.optString("project", ""), vistos);
                } catch (Exception ignored) { }
            }
        } catch (Exception ignored) {
            // porta ocupada ou rede sem broadcast: a varredura da sub-rede continua valendo
        }
    }

    void testar(String ip, Set<String> vistos) {
        boolean nova = aberta(ip, Enderecos.PORTA), antiga = aberta(ip, Enderecos.PORTA_ANTIGA);
        for (String url : Enderecos.candidatos(ip)) {
            if (!(url.endsWith(":" + Enderecos.PORTA) ? nova : antiga)) continue;
            Sonda.Achado a = Sonda.testar(url, 1200);
            if (a != null) { achou(url, "", null, vistos); return; }
        }
    }

    static boolean aberta(String ip, int porta) {
        try (java.net.Socket s = new java.net.Socket()) { s.connect(new InetSocketAddress(ip, porta), 450); return true; } catch (Exception e) { return false; }
    }

    void achou(String url, String nome, String projeto, Set<String> vistos) {
        boolean novo = vistos.add(url);
        // o anúncio chega depois da varredura com o nome do PC: manda de novo, com o nome
        if (!novo && (nome == null || nome.isEmpty())) return;
        try {
            JSONObject o = new JSONObject().put("url", url).put("nome", nome == null ? "" : nome).put("projeto", projeto == null ? "" : projeto);
            if (nome != null && !nome.isEmpty()) lembrarNome(url, nome, projeto);
            js("window.bsAchou && bsAchou(" + o + ")");
        } catch (Exception ignored) { }
    }

    /** atualiza o nome de um PC que já está na lista (sem colocar na lista quem nunca foi aberto) */
    synchronized void lembrarNome(String url, String nome, String projeto) {
        JSONArray l = guardados();
        boolean mudou = false;
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i);
            if (o != null && url.equals(o.optString("url"))) {
                try { o.put("nome", nome); if (projeto != null) o.put("projeto", projeto); mudou = true; } catch (Exception ignored) { }
            }
        }
        if (mudou) prefs.edit().putString("pcs", l.toString()).apply();
    }

    void js(String codigo) { runOnUiThread(() -> { if (naConexao) web.evaluateJavascript(codigo, null); }); }

    // ---------- ponte com a página (window.BSApp) ----------
    /** Só a tela de conexão (do próprio app) usa a lista e a conexão; a IDE do PC só pode salvar um arquivo baixado. */
    class Ponte {
        @JavascriptInterface public String pcs() { return naConexao ? guardados().toString() : "[]"; }
        @JavascriptInterface public String versao() { return MainActivity.this.versao(); }
        @JavascriptInterface public void procurar() { if (naConexao) MainActivity.this.procurar(); }
        @JavascriptInterface public void esquecer(String url) { if (naConexao && url != null) MainActivity.this.esquecer(url); }
        /** "" se abriu, ou a mensagem do erro */
        @JavascriptInterface public String conectar(String endereco) {
            if (!naConexao) return "";
            if (Enderecos.normalizar(endereco) == null) return "Digite o IP do PC, como 192.168.0.10 (com :porta, se mudou a 4791).";
            ligar(endereco);
            return "";
        }
        /** o PC à espera de um sim: {url, impressao, mudou}; "" se nenhum */
        @JavascriptInterface public String pendente() {
            Sonda.Achado a = pendente;
            if (!naConexao || a == null) return "";
            try { return new JSONObject().put("url", a.url).put("impressao", a.impressao).put("mudou", aceita(a.url) != null).toString(); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void responder(String url, boolean sim) {
            Sonda.Achado a = pendente;
            if (!naConexao || a == null || !a.url.equals(url)) return;
            pendente = null;
            if (!sim) return;
            if (!a.impressao.isEmpty()) aceitar(a.url, a.impressao);
            runOnUiThread(() -> abrir(a.url));
        }
        /** arquivo que a página gerou na hora (blob: ou data:), em base64 */
        @JavascriptInterface public void salvar(String nome, String tipo, String base64) {
            try { gravar(nome, tipo, new java.io.ByteArrayInputStream(Base64.decode(base64, Base64.DEFAULT))); }
            catch (Exception e) { aviso("Não deu para salvar: " + e.getMessage()); }
        }
    }

    String versao() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
    }

    // ---------- navegação ----------
    class Cliente extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            String url = u.toString();
            if ("bluescreen".equals(u.getScheme())) { abrirDoLink(new Intent(Intent.ACTION_VIEW, u)); return true; }
            if (url.startsWith(CONECTAR)) return false;
            String o = Enderecos.origem(url);
            if (o != null && o.equals(servidor)) return false;
            // link para fora (documentação, GitHub...): no navegador do celular
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
            return true;
        }

        @Override
        public void onPageStarted(WebView v, String url, android.graphics.Bitmap icone) {
            naConexao = url != null && url.startsWith(CONECTAR);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError erro) {
            if (!req.isForMainFrame() || naConexao) return;
            conectar(semResposta(servidor, String.valueOf(erro.getDescription())));
        }

        /** O certificado do PC não tem autoridade: passa só o que a pessoa aceitou, e só para o PC que está aberto. */
        @Override
        public void onReceivedSslError(WebView v, SslErrorHandler h, SslError erro) {
            String o = Enderecos.origem(erro.getUrl()), sim = o == null ? null : aceita(o);
            if (o != null && o.equals(servidor) && sim != null && sim.equals(impressao(erro.getCertificate()))) { h.proceed(); return; }
            h.cancel();
            if (o == null || !o.equals(servidor)) return;
            conectar(null);
            ligar(o);
        }

        String impressao(SslCertificate c) {
            // o próprio certificado, em todas as versões do Android (getX509Certificate só existe do 10 em diante)
            Bundle b = SslCertificate.saveState(c);
            byte[] der = b == null ? null : b.getByteArray("x509-certificate");
            return der == null ? "" : Sonda.impressao(der);
        }
    }

    class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (arquivos != null) arquivos.onReceiveValue(null);
            arquivos = cb;
            Intent i = p.createIntent();
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, ESCOLHER_ARQUIVO); return true; }
            catch (ActivityNotFoundException e) { arquivos = null; return false; }
        }
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        if (pedido != ESCOLHER_ARQUIVO || arquivos == null) { super.onActivityResult(pedido, resultado, dados); return; }
        Uri[] r = null;
        if (resultado == RESULT_OK && dados != null) {
            if (dados.getClipData() != null) {
                r = new Uri[dados.getClipData().getItemCount()];
                for (int i = 0; i < r.length; i++) r[i] = dados.getClipData().getItemAt(i).getUri();
            } else if (dados.getData() != null) r = new Uri[]{dados.getData()};
        }
        arquivos.onReceiveValue(r);
        arquivos = null;
    }

    // ---------- downloads ----------
    void baixar(String url, String agente, String disposicao, String tipo, long tamanho) {
        String nome = URLUtil.guessFileName(url, disposicao, tipo);
        if (url.startsWith("blob:") || url.startsWith("data:")) {
            // o arquivo só existe na página: ela lê e manda em base64 pela ponte
            String js = "(async()=>{try{const b=await (await fetch(" + JSONObject.quote(url) + ")).blob();const r=new FileReader();"
                    + "r.onload=()=>BSApp.salvar(" + JSONObject.quote(nome) + ",b.type||" + JSONObject.quote(tipo == null ? "" : tipo) + ",String(r.result).split(',')[1]||'');"
                    + "r.readAsDataURL(b);}catch(e){}})()";
            web.evaluateJavascript(js, null);
            return;
        }
        String origem = Enderecos.origem(url);
        if (origem != null && url.startsWith("https://")) {
            if (origem.equals(servidor)) fila.execute(() -> baixarDoPc(url, nome, tipo, aceita(origem)));
            return;
        }
        try {
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) r.addRequestHeader("Cookie", cookies);
            r.addRequestHeader("User-Agent", agente);
            if (tipo != null) r.setMimeType(tipo);
            r.setTitle(nome);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            if (Build.VERSION.SDK_INT >= 29) r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, nome);
            else r.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, nome);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            aviso("Baixando " + nome);
        } catch (Exception e) { aviso("Não deu para baixar: " + e.getMessage()); }
    }

    /** O gerenciador de downloads do Android não aceita o certificado do PC: o app mesmo baixa, conferindo a impressão. */
    void baixarDoPc(String url, String nome, String tipo, String impressao) {
        HttpURLConnection c = null;
        try {
            c = Sonda.abrir(url, impressao);
            c.setConnectTimeout(10000);
            c.setReadTimeout(60000);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null) c.setRequestProperty("Cookie", cookies);
            if (c.getResponseCode() != 200) throw new Exception("o PC respondeu " + c.getResponseCode());
            aviso("Baixando " + nome);
            try (InputStream in = c.getInputStream()) { gravar(nome, tipo, in); }
        } catch (Exception e) { aviso("Não deu para baixar: " + e.getMessage()); }
        finally { if (c != null) c.disconnect(); }
    }

    static void copiar(InputStream de, OutputStream para) throws Exception {
        byte[] b = new byte[65536];
        int n;
        while ((n = de.read(b)) > 0) para.write(b, 0, n);
    }

    void gravar(String nome, String tipo, InputStream dados) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, nome);
            if (tipo != null && !tipo.isEmpty()) v.put(MediaStore.Downloads.MIME_TYPE, tipo);
            Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) throw new Exception("pasta Downloads indisponível");
            try (OutputStream o = getContentResolver().openOutputStream(u)) { if (o == null) throw new Exception("sem acesso"); copiar(dados, o); }
            catch (Exception e) { getContentResolver().delete(u, null, null); throw e; }
            aviso("Salvo em Downloads: " + nome);
        } else {
            File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            File f = new File(dir, nome);
            try (FileOutputStream o = new FileOutputStream(f)) { copiar(dados, o); }
            aviso("Salvo em " + f.getAbsolutePath());
        }
    }

    void aviso(String t) { runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_SHORT).show()); }

    // ---------- voltar ----------
    /** Na IDE: o primeiro "voltar" fecha o que estiver aberto (como Esc); o segundo, em 2 s, volta à escolha do PC. */
    void voltar() {
        // na escolha do PC, voltar sai do app (o histórico tem a IDE de antes, e voltar para ela sem o PC escolhido
        // deixaria o app sem saber com quem fala)
        if (naConexao) { finish(); return; }
        long agora = System.currentTimeMillis();
        if (agora - voltouEm < 2000) { voltouEm = 0; conectar(null); return; }
        voltouEm = agora;
        web.evaluateJavascript("(()=>{const t=document.activeElement||document.body;const o={key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true};"
                + "t.dispatchEvent(new KeyboardEvent('keydown',o));t.dispatchEvent(new KeyboardEvent('keyup',o));})()", null);
        aviso("Toque em voltar de novo para trocar de PC");
    }

    /** Android 12 e anteriores; do 13 em diante o gesto chega pelo OnBackInvokedCallback registrado no onCreate */
    @SuppressWarnings("deprecation")
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override
    public void onBackPressed() { voltar(); }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush(); // a sessão (PIN) sobrevive ao app fechado
    }

    @Override
    protected void onDestroy() {
        fila.shutdownNow();
        web.destroy();
        super.onDestroy();
    }
}
