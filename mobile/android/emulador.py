#!/usr/bin/env python3
"""O app num Android de verdade (emulador), contra um PC de mentira com certificado próprio. Só na esteira (Linux, KVM).

    python3 emulador.py app-release.apk PASTA

A pessoa confere a impressão uma vez; o PC de sempre abre direto; um certificado trocado não recebe nada antes de um sim.
"""
import http.server, os, re, ssl, subprocess, sys, threading, time

APK, OUT = sys.argv[1], sys.argv[2]
SDK = os.environ['ANDROID_HOME']
TOOLS = f'{SDK}/cmdline-tools/latest/bin'
IMAGE = 'system-images;android-34;google_apis;x86_64'
ORIGIN = 'https://10.0.2.2:4791'
os.makedirs(OUT, exist_ok=True)
seen, bad = [], 0


def check(what, ok, extra=''):
    global bad
    bad += not ok
    print(f"{'ok    ' if ok else 'FALHOU'} {what}" + ('' if ok else f'  ({extra})'), flush=True)


class Pc(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def do_GET(self):
        seen.append((self.path, self.headers.get('User-Agent', ''), self.headers.get('Cookie', '')))
        session = self.path == '/api/session'
        body = b'{"remote":true,"authed":false}' if session else '<!doctype html><title>PC</title><h1>IDE do PC</h1>'.encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json' if session else 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        if self.path == '/':
            self.send_header('Set-Cookie', 'sessao=segredo; Max-Age=9999; Secure; HttpOnly')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


def pc(name):
    """Um PC com um certificado novo; devolve o servidor e a impressão."""
    key, cert = f'{OUT}/{name}.key', f'{OUT}/{name}.pem'
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', key,
                    '-out', cert, '-days', '397', '-subj', '/CN=BlueScreen em PC', '-addext', 'subjectAltName=DNS:PC'], check=True, capture_output=True)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(cert, key)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 4791), Pc, bind_and_activate=False)
    server.allow_reuse_address = True
    server.server_bind()
    server.server_activate()
    server.socket = ctx.wrap_socket(server.socket, server_side=True, do_handshake_on_connect=False)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    line = subprocess.run(['openssl', 'x509', '-in', cert, '-noout', '-fingerprint', '-sha256'], check=True, capture_output=True, text=True).stdout
    return server, line.strip().split('=')[1]


def adb(*a, ms=60):
    return subprocess.run([f'{SDK}/platform-tools/adb', *a], capture_output=True, text=True, timeout=ms).stdout


def screen():
    adb('shell', 'uiautomator', 'dump', '/sdcard/t.xml')
    return adb('shell', 'cat', '/sdcard/t.xml')


def until(f, seconds):
    end = time.time() + seconds
    while time.time() < end:
        try:
            if x := f():
                return x
        except subprocess.TimeoutExpired:
            pass
        time.sleep(1)


def tap(text):
    m = re.search(r'text="%s"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"' % re.escape(text), screen())
    if not m:
        return False
    a, b, c, d = map(int, m.groups())
    adb('shell', 'input', 'tap', str((a + c) // 2), str((b + d) // 2))
    return True


def photo(name):
    with open(f'{OUT}/{name}.png', 'wb') as f:
        f.write(subprocess.run([f'{SDK}/platform-tools/adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


opened = lambda: any(p == '/' for p, _, _ in seen)

# as duas ferramentas procuram o aparelho em pastas diferentes quando ninguém diz qual
os.environ['ANDROID_AVD_HOME'] = os.path.abspath(f'{OUT}/avd')
os.makedirs(os.environ['ANDROID_AVD_HOME'], exist_ok=True)
subprocess.run(f'yes | {TOOLS}/sdkmanager --install "{IMAGE}" emulator platform-tools > /dev/null', shell=True, check=True)
subprocess.run(f'echo no | {TOOLS}/avdmanager create avd -f -n bs -k "{IMAGE}" -d pixel_5', shell=True, check=True, stdout=subprocess.DEVNULL)
emulator = subprocess.Popen([f'{SDK}/emulator/emulator', '-avd', 'bs', '-no-window', '-no-audio', '-no-boot-anim', '-no-snapshot', '-gpu', 'swiftshader_indirect'],
                            stdout=open(f'{OUT}/emulador.txt', 'w'), stderr=subprocess.STDOUT)
server = None
try:
    on = until(lambda: emulator.poll() is not None or adb('shell', 'getprop', 'sys.boot_completed').strip() == '1', 400) and emulator.poll() is None
    check('o Android liga', on, open(f'{OUT}/emulador.txt', errors='replace').read()[-3000:])
    if not on:
        sys.exit(1)
    adb('shell', 'settings', 'put', 'global', 'window_animation_scale', '0')
    check('o app se instala', 'Success' in adb('install', APK, ms=180))
    server, mark = pc('primeiro')
    go = lambda: adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', f'bluescreen://abrir?url={ORIGIN}')
    go()
    ask = until(lambda: (lambda s: s if 'É igual, abrir' in s else None)(screen()), 120)
    photo('pergunta')
    check('pergunta antes de abrir', bool(ask) and not opened(), (screen()[-1500:], seen))
    check('mostrando a impressão do certificado', mark in (ask or ''), mark)
    tap('É igual, abrir')
    check('aceito, abre a IDE do PC', bool(until(opened, 40)), seen)
    check('dizendo que é o app', any('BlueScreenApp/' in a for p, a, _ in seen if p == '/'), seen)
    until(lambda: 'IDE do PC' in screen(), 30)
    photo('aberta')
    adb('shell', 'input', 'keyevent', 'HOME')  # guarda a sessão
    time.sleep(3)

    seen.clear()
    adb('shell', 'am', 'force-stop', 'io.github.martindevbr.bluescreen')
    adb('shell', 'monkey', '-p', 'io.github.martindevbr.bluescreen', '-c', 'android.intent.category.LAUNCHER', '1')
    check('pelo ícone, volta ao mesmo PC sem perguntar', bool(until(opened, 60)), screen()[-1500:])
    check('com a sessão de antes', any('segredo' in c for p, _, c in seen if p == '/'), seen)

    adb('shell', 'am', 'force-stop', 'io.github.martindevbr.bluescreen')
    server.shutdown()
    server.server_close()
    seen.clear()
    server, other = pc('segundo')
    adb('shell', 'monkey', '-p', 'io.github.martindevbr.bluescreen', '-c', 'android.intent.category.LAUNCHER', '1')
    ask = until(lambda: (lambda s: s if other in s else None)(screen()), 90)
    photo('trocado')
    check('outro certificado no mesmo endereço é avisado', 'diferente' in (ask or '').lower(), screen()[-1500:])
    check('e não recebe a sessão nem abre', not opened() and not any(c for _, _, c in seen), seen)
except Exception as e:
    check('sem erro no meio', False, repr(e))
    photo('erro')
finally:
    if server:
        server.shutdown()
    print(adb('logcat', '-d', '-s', 'AndroidRuntime:E', 'chromium:E')[-3000:])
    adb('emu', 'kill')
    try:
        emulator.wait(30)
    except subprocess.TimeoutExpired:
        emulator.kill()
sys.exit(bad > 0)
