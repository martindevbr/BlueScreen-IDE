package io.github.martindevbr.bluescreen;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.Arrays;

public class EnderecosTest {
    @Test
    public void aceitaOsJeitosDeDigitar() {
        assertEquals("https://192.168.0.10:4791", Enderecos.normalizar("  192.168.0.10  "));
        assertEquals("https://192.168.0.10:5000", Enderecos.normalizar("192.168.0.10:5000"));
        assertEquals("https://10.0.2.2:4791", Enderecos.normalizar("HTTPS://10.0.2.2/instalar"));
        assertEquals("http://10.0.2.2:4748", Enderecos.normalizar("http://10.0.2.2/?x=1"));
        assertEquals("http://172.16.5.1:4748", Enderecos.normalizar("http://172.16.5.1:4748/"));
    }

    @Test
    public void ondeProcurar() {
        assertEquals(Arrays.asList("https://10.0.0.2:4791", "https://10.0.0.2:4748", "http://10.0.0.2:4748"), Enderecos.candidatos("10.0.0.2"));
        assertEquals(Arrays.asList("https://10.0.0.2:4748", "http://10.0.0.2:4748"), Enderecos.candidatos("http://10.0.0.2:4748"));
        // quem escreveu https nunca cai para http
        assertEquals(Arrays.asList("https://10.0.0.2:4791"), Enderecos.candidatos("https://10.0.0.2"));
        assertTrue(Enderecos.candidatos("meupc.local").isEmpty());
    }

    @Test
    public void recusaOQueOServidorTambemRecusa() {
        for (String s : new String[]{null, "", "meupc.local", "ftp://192.168.0.10", "javascript:alert(1)", "192.168.0.256", "192.168.0", "192.168.00.1",
                "192.168.0.10:", "192.168.0.10:99999", "user@192.168.0.10", "https://1.2.3.4:4791@evil.com", "0.0.0.0", "https://https://1.2.3.4"}) assertNull(s, Enderecos.normalizar(s));
    }

    @Test
    public void origemDeUmaUrl() {
        assertEquals("https://192.168.0.10:4791", Enderecos.origem("https://192.168.0.10:4791/api/session"));
        assertEquals("https://192.168.0.10:4791", Enderecos.origem("wss://192.168.0.10:4791/ws"));
        assertEquals("https://192.168.0.10:443", Enderecos.origem("https://192.168.0.10/"));
        assertNull(Enderecos.origem("file:///android_asset/conectar.html"));
        assertNull(Enderecos.origem("https://github.com/martindevbr"));
    }

    @Test
    public void impressaoComoNasConfiguracoes() {
        assertEquals("E3:B0:C4:42:98:FC:1C:14:9A:FB:F4:C8:99:6F:B9:24:27:AE:41:E4:64:9B:93:4C:A4:95:99:1B:78:52:B8:55", Sonda.impressao(new byte[0]));
    }
}
