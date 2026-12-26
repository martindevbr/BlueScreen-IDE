package io.github.martindevbr.bluescreen;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.Locale;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

/**
 * Falar com o BlueScreen de um PC. O certificado dele é assinado por ele mesmo (nenhuma autoridade assina o de um IP),
 * então quem o confere é a impressão SHA-256 que a pessoa aceitou na primeira vez: só ela vale, e nada mais.
 * Java puro, para o teste rodar na JVM.
 */
public final class Sonda {
    private Sonda() {}

    /** O que uma procura achou. `impressao` é "" sem criptografia. */
    public static final class Achado {
        public final String url, impressao;
        Achado(String url, String impressao) { this.url = url; this.impressao = impressao; }
    }

    /** Aceita um certificado só: o de `esperada`. Sem ela, guarda o que viu, para perguntar à pessoa. */
    static final class Guarda implements X509TrustManager {
        final String esperada;
        volatile String vista = "";
        Guarda(String esperada) { this.esperada = esperada; }

        @Override public void checkClientTrusted(X509Certificate[] c, String tipo) throws CertificateException { throw new CertificateException("só o PC mostra certificado"); }

        @Override public void checkServerTrusted(X509Certificate[] c, String tipo) throws CertificateException {
            if (c == null || c.length == 0) throw new CertificateException("sem certificado");
            vista = impressao(c[0].getEncoded());
            if (esperada != null && !esperada.equals(vista)) throw new CertificateException("o certificado do PC é outro");
        }

        @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
    }

    /** SHA-256 como as Configurações do BlueScreen a escrevem: "AB:CD:..." */
    public static String impressao(byte[] der) {
        try {
            StringBuilder s = new StringBuilder();
            for (byte b : MessageDigest.getInstance("SHA-256").digest(der)) {
                if (s.length() > 0) s.append(':');
                s.append(String.format(Locale.ROOT, "%02X", b & 255));
            }
            return s.toString();
        } catch (GeneralSecurityException e) { throw new IllegalStateException(e); }
    }

    /** Uma conexão que só conversa com o PC do certificado aceito. */
    public static HttpURLConnection abrir(String url, String impressao) throws IOException {
        if (url.startsWith("https://") && (impressao == null || impressao.isEmpty())) throw new IOException("certificado ainda não aceito");
        return abrir(url, new Guarda(impressao));
    }

    private static HttpURLConnection abrir(String url, Guarda g) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(false);
        if (c instanceof HttpsURLConnection) {
            HttpsURLConnection s = (HttpsURLConnection) c;
            try {
                SSLContext ctx = SSLContext.getInstance("TLS");
                ctx.init(null, new TrustManager[]{g}, null);
                s.setSSLSocketFactory(ctx.getSocketFactory());
            } catch (GeneralSecurityException e) { throw new IOException(e); }
            // a impressão já diz quem é; o nome no certificado é o do PC, e o endereço muda com a rede
            s.setHostnameVerifier((nome, sessao) -> true);
        }
        return c;
    }

    /** O BlueScreen que responde em `url`, ou null. Nada da pessoa vai neste pedido: nem cookie, nem PIN. */
    public static Achado testar(String url, int espera) {
        Guarda g = new Guarda(null);
        HttpURLConnection c = null;
        try {
            c = abrir(url + "/api/session", g);
            c.setConnectTimeout(espera);
            c.setReadTimeout(espera * 3);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                byte[] b = new byte[512];
                int n = 0, k;
                while (n < b.length && (k = in.read(b, n, b.length - n)) > 0) n += k;
                // o BlueScreen da rede responde {"remote":true,"authed":...}
                if (!new String(b, 0, n, StandardCharsets.UTF_8).contains("\"remote\":true")) return null;
            }
            return new Achado(url, g.vista);
        } catch (IOException | RuntimeException e) {
            return null;
        } finally { if (c != null) c.disconnect(); }
    }
}
