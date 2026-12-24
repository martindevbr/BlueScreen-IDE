"""Memória e tempos dos dois núcleos com um projeto de 10.000 arquivos.

  python medir.py --rust <bluescreen.exe em Rust> [--porta 4810]

Cada passo mostra a memória só do processo (privada, em MB) e o tempo da resposta. Os núcleos sobem um de cada vez, em
portas de teste e com pastas de dados próprias, e são encerrados pelo id.
"""
import sys
sys.stdout.reconfigure(encoding="utf-8")
import argparse, concurrent.futures, ctypes as C, json, os, shutil, subprocess, sys, time, urllib.parse, urllib.request
import juntos  # nada do que se abre aqui sobra, nem quando o teste é morto no meio
here = os.path.dirname(os.path.abspath(__file__))
app = os.path.dirname(os.path.dirname(here))
sys.argv, args = sys.argv[:1], sys.argv[1:]


class Counters(C.Structure):
    _fields_ = [("cb", C.c_uint32), ("faults", C.c_uint32)] + [(n, C.c_size_t) for n in ("peak_ws", "ws", "a", "b", "c", "d", "pagefile", "peak_pagefile", "private")]


def private(p):
    m = Counters(cb=C.sizeof(Counters))
    C.windll.psapi.GetProcessMemoryInfo(C.c_void_p(int(p._handle)), C.byref(m), m.cb)
    return m.private / 1048576, m.peak_pagefile / 1048576


def sample(d):
    if os.path.exists(os.path.join(d, "pronto")):
        return
    shutil.rmtree(d, ignore_errors=True)
    for i in range(100):
        os.makedirs(os.path.join(d, f"modulo{i:02}", "src"))
        for j in range(100):
            ext = ["java", "js", "py", "txt", "xml"][j % 5]
            with open(os.path.join(d, f"modulo{i:02}", "src", f"Arquivo{i:02}_{j:02}.{ext}"), "w", encoding="utf-8") as f:
                for k in range(40):
                    f.write(f"linha {k} do arquivo {i}-{j}: valor = {i * j * k}; // comentário qualquer\n")
    open(os.path.join(d, "pronto"), "w").close()


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--rust", required=True)
    a.add_argument("--porta", type=int, default=4810)
    a.add_argument("--so", default="")
    o = a.parse_args(args)
    assert 4800 <= o.porta <= 4899
    lab = os.path.join(os.path.dirname(app), "target", "lab")
    proj = os.path.join(lab, "dez-mil")
    sample(proj)
    for name, exe in (("Rust", o.rust), ("Lychee", os.path.join(app, "target", "lychee", "bluescreen.exe"))):
        if o.so and o.so != name:
            continue
        home = os.path.join(lab, "home-medir-" + name)
        shutil.rmtree(home, ignore_errors=True)
        os.makedirs(home)
        env = dict(os.environ, BLUESCREEN_CHAVE=os.environ.get("BLUESCREEN_CHAVE", "chave-de-teste-chave-de-teste-chave-de-teste"), BLUESCREEN_PORT=str(o.porta), BLUESCREEN_LAN_PORT=str(o.porta + 1), BLUESCREEN_HOME=home, BLUESCREEN_AUTOMATION_FILE=os.path.join(home, "automation.json"), BLUESCREEN_PLUGIN_REPO=os.path.join(lab, "loja"))
        t = time.time()
        p = subprocess.Popen([exe, lab, "--no-open", "--web"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        url = f"http://127.0.0.1:{o.porta}/api/"

        def get(path, data=None):
            with urllib.request.urlopen(urllib.request.Request(url + path, data=data, headers={"x-bluescreen-token": env["BLUESCREEN_CHAVE"]}), timeout=60) as r:
                return len(r.read())

        def step(what, *paths):
            t = time.time()
            # como a página: até seis pedidos ao mesmo tempo
            with concurrent.futures.ThreadPoolExecutor(6) as ex:
                size = sum(ex.map(get, paths))
            ms = (time.time() - t) * 1000
            m = private(p)
            print(f"{name:7} {what:34} {ms:7.0f} ms {size / 1024:8.0f} KB  memória {m[0]:6.1f} MB (pico {m[1]:.0f})", flush=True)

        try:
            while True:
                try:
                    get("session")
                    break
                except OSError:
                    time.sleep(0.02)
            print(f"{name:7} abriu em {(time.time() - t) * 1000:.0f} ms")
            time.sleep(1)
            q = "project=" + urllib.parse.quote(proj)
            step("parado", "session")
            if name == "Lychee":
                get(f"trust?{q}", b'{"trust":true}')
            step("página (config, plugins...)", "config", "plugins", "settings", "session", "terminal/shells", "config")
            step("projeto (árvore, resumo, visão)", f"tree?{q}", f"summary?{q}", f"overview?{q}", f"changes?{q}", f"watch?{q}")
            step("índice", f"index?{q}&meta=1")
            step("índice de novo", f"index?{q}&meta=1")
            step("busca comum", f"search?{q}&q=valor")
            step("busca rara", f"search?{q}&q=arquivo%2099-99")
            step("seis buscas juntas", *[f"search?{q}&q=linha%20{i}" for i in range(6)])
            step("busca com expressão", f"search?{q}&regex=1&q=valor%20%3D%20%5Cd%2B7%3B")
            step("60 arquivos abertos e conferidos", *[f"{r}?{q}&file=modulo{i:02}/src/Arquivo{i:02}_01.js" for i in range(30) for r in ("file", "summary")])
            time.sleep(20)
            step("20 s depois", "session")
        finally:
            p.kill()
            p.wait()


main()
