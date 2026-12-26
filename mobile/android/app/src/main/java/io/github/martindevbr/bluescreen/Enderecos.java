package io.github.martindevbr.bluescreen;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Endereço do BlueScreen no PC. A rede local do BlueScreen só aceita o IP escrito (um nome como meupc.local é
 * recusado pelo servidor, contra DNS rebinding), então o app também só aceita IP: "192.168.0.10",
 * "192.168.0.10:4791" ou "https://192.168.0.10:4791/qualquer/coisa" viram "https://192.168.0.10:4791".
 * Java puro (sem android.*), para o teste rodar na JVM.
 */
public final class Enderecos {
    /** porta da rede local do BlueScreen (BLUESCREEN_LAN_PORT muda no PC; aí a pessoa digita a porta) */
    public static final int PORTA = 4791;
    /** a da versão anterior, que falava sem criptografia; quem se atualizou por cima dela continua na mesma */
    public static final int PORTA_ANTIGA = 4748;

    private Enderecos() {}

    /** Origem "https://ip:porta" (http só para quem o escreveu), ou null se não for um endereço aceito. */
    public static String normalizar(String bruto) {
        String[] p = partes(bruto);
        if (p == null) return null;
        String esquema = p[0].isEmpty() ? "https" : p[0];
        String porta = !p[2].isEmpty() ? p[2] : String.valueOf(esquema.equals("http") ? PORTA_ANTIGA : PORTA);
        return esquema + "://" + p[1] + ":" + porta;
    }

    /**
     * Onde procurar o que a pessoa digitou, na ordem. Com criptografia primeiro, também quando o endereço guardado é
     * de antes dela; quem escreveu https nunca cai para http.
     */
    public static List<String> candidatos(String bruto) {
        String[] p = partes(bruto);
        List<String> r = new ArrayList<>();
        if (p == null) return r;
        boolean seguro = p[0].equals("https");
        List<String> portas = new ArrayList<>();
        if (!p[2].isEmpty()) portas.add(p[2]);
        else {
            portas.add(String.valueOf(PORTA));
            if (!seguro) portas.add(String.valueOf(PORTA_ANTIGA));
        }
        for (String porta : portas) r.add("https://" + p[1] + ":" + porta);
        if (!seguro) r.add("http://" + p[1] + ":" + portas.get(portas.size() - 1));
        return Collections.unmodifiableList(r);
    }

    /** {esquema, ip, porta}, com "" no que não foi escrito; null se não for um endereço aceito. */
    private static String[] partes(String bruto) {
        if (bruto == null) return null;
        String s = bruto.trim(), esquema = "";
        String lower = s.toLowerCase(Locale.ROOT);
        for (String e : new String[]{"http", "https"}) if (lower.startsWith(e + "://")) esquema = e;
        if (!esquema.isEmpty()) s = s.substring(esquema.length() + 3);
        else if (lower.contains("://")) return null;
        for (char fim : new char[]{'/', '?', '#'}) if (s.indexOf(fim) >= 0) s = s.substring(0, s.indexOf(fim));
        String porta = "";
        int dois = s.lastIndexOf(':');
        if (dois >= 0) {
            porta = s.substring(dois + 1);
            s = s.substring(0, dois);
            if (porta.isEmpty() || porta.length() > 5 || !digitos(porta)) return null;
            int n = Integer.parseInt(porta);
            if (n < 1 || n > 65535) return null;
            porta = String.valueOf(n);
        }
        return ipv4(s) ? new String[]{esquema, s, porta} : null;
    }

    private static boolean digitos(String s) {
        for (char c : s.toCharArray()) if (c < '0' || c > '9') return false;
        return true;
    }

    /** "a.b.c.d" com cada parte de 0 a 255, sem zeros à esquerda (que alguns sistemas leem como octal). */
    public static boolean ipv4(String h) {
        String[] p = h.split("\\.", -1);
        if (p.length != 4) return false;
        for (String x : p) {
            if (x.isEmpty() || x.length() > 3 || !digitos(x)) return false;
            if (x.length() > 1 && x.charAt(0) == '0') return false;
            if (Integer.parseInt(x) > 255) return false;
        }
        return !h.equals("0.0.0.0") && !h.startsWith("255.");
    }

    /** a origem de uma URL qualquer ("https://1.2.3.4:4791/api/x" -> "https://1.2.3.4:4791"), ou null */
    public static String origem(String url) {
        if (url == null) return null;
        String l = url.toLowerCase(Locale.ROOT);
        // o canal da IDE com o PC é da mesma origem
        if (l.startsWith("wss://") || l.startsWith("ws://")) { url = "http" + url.substring(2); l = "http" + l.substring(2); }
        if (!l.startsWith("http://") && !l.startsWith("https://")) return null;
        String[] p = partes(url);
        if (p == null) return null;
        return p[0] + "://" + p[1] + ":" + (!p[2].isEmpty() ? p[2] : p[0].equals("https") ? "443" : "80");
    }
}
