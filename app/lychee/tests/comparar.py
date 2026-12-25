"""Sobe os dois núcleos, compara os dois pedido a pedido (comparar.lych) e encerra só os que subiu.

  python comparar.py --rust <bluescreen.exe em Rust> --lychee <lychee.exe> [--porta 4800] [--tudo] [--deixar]

O núcleo em Rust, antes de abrir, manda /api/shutdown a quem estiver na porta dele, e sem BLUESCREEN_PORT ela é a 4747: a
da IDE que a pessoa está usando. Por isso ele só é aberto por aqui (ou pelo rust-teste.py), sempre com porta e pasta de
teste. Portas aceitas: 4800 a 4899. --deixar mantém os dois abertos até um Enter, para olhar no navegador.
"""
import argparse, json, os, shutil, socket, subprocess, sys, time
import juntos  # nada do que se abre aqui sobra, nem quando o teste é morto no meio

here = os.path.dirname(os.path.abspath(__file__))
app = os.path.dirname(os.path.dirname(here))


def busy(port):
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", port)) == 0


def prepare(home):
    """As ferramentas de linguagem e os plugins de mentira, iguais nos dois."""
    shutil.copytree(os.path.join(here, "falsos", "plugins"), os.path.join(home, "plugins"))
    fake = os.path.join(here, "falsos", "ferramenta.js")
    tools = [
        {"id": "falso-lsp", "name": "Falso", "command": "node", "args": [fake], "langs": ["falso"]},
        {"id": "falso-dap", "kind": "dap", "name": "Falso DAP", "command": "node", "args": [fake, "{port}"], "langs": ["falso"], "tcp": True},
        {"id": "falso-morto", "name": "Morto", "command": "node", "args": ["-e", "process.exit(7)", "{port}"], "tcp": True},
    ]
    with open(os.path.join(home, "tools.json"), "w", encoding="utf-8") as f:
        json.dump(tools, f)


def start(exe, port, home, lab, env):
    assert 4800 <= port <= 4899, "porta de teste entre 4800 e 4899"
    assert "target" in home.lower().split(os.sep), "pasta de teste abaixo de uma pasta target"
    if busy(port):
        sys.exit(f"a porta {port} está em uso por outro; escolha outra com --porta")
    shutil.rmtree(home, ignore_errors=True)
    os.makedirs(home)
    prepare(home)
    env = dict(env, BLUESCREEN_CHAVE=os.environ.get("BLUESCREEN_CHAVE", "chave-de-teste-chave-de-teste-chave-de-teste"), BLUESCREEN_PORT=str(port), BLUESCREEN_LAN_PORT=str(port + 1), BLUESCREEN_HOME=home, BLUESCREEN_SEM_LIXEIRA=lab,
               BLUESCREEN_AUTOMATION_FILE=os.path.join(home, "automation.json"))
    log = open(home + ".log", "wb")
    p = subprocess.Popen([exe, lab, "--no-open", "--web"], env=env, stdout=log, stderr=log, stdin=subprocess.DEVNULL)
    for _ in range(100):
        if busy(port):
            break
        if p.poll() is not None:
            sys.exit(f"{exe} não abriu; veja {home}.log")
        time.sleep(0.1)
    return p


a = argparse.ArgumentParser()
a.add_argument("--rust", required=True)
a.add_argument("--lychee", required=True)
a.add_argument("--porta", type=int, default=4800)
a.add_argument("--tudo", action="store_true")
a.add_argument("--deixar", action="store_true")
o = a.parse_args()
lab = os.path.join(os.path.dirname(app), "target", "lab")
os.makedirs(os.path.join(lab, "bin"), exist_ok=True)
subprocess.run([o.lychee, "build", os.path.join(here, "svn_falso.lych"), "-o", os.path.join(lab, "bin", "svn.exe")], check=True, stdout=subprocess.DEVNULL)
# sempre o programa de agora: comparar um que já estava compilado não diz nada do código
mine = os.path.join(app, "target", "lychee", "comparado.exe")
subprocess.run([o.lychee, "build", os.path.join(os.path.dirname(here), "main.lych"), "-o", mine], check=True, stdout=subprocess.DEVNULL)
# datas fixas: o mesmo commit tem o mesmo hash nos dois
env = juntos.limpo(PATH=os.path.join(lab, "bin") + ";" + os.environ["PATH"], GIT_AUTHOR_DATE="2026-02-03T04:05:06Z", GIT_COMMITTER_DATE="2026-02-03T04:05:06Z")
# a loja de plugins é uma pasta: nenhum dos dois pede nada ao GitHub
shop = os.path.join(lab, "loja")
subprocess.run(["cmd", "/c", "rmdir", "/s", "/q", shop], stderr=subprocess.DEVNULL)
shutil.copytree(os.path.join(here, "falsos", "loja"), os.path.join(shop, "plugins"))
for c in (["init", "-q"], ["add", "."], ["-c", "user.name=Ana", "-c", "user.email=ana@exemplo.com", "commit", "-qm", "loja"]):
    subprocess.run(["git", "-C", shop, *c], check=True, env=env, stderr=subprocess.DEVNULL)
env["BLUESCREEN_PLUGIN_REPO"] = shop
running = []
code = 1
try:
    running.append(start(o.rust, o.porta, os.path.join(lab, "home-rust"), lab, env))
    running.append(start(mine, o.porta + 2, os.path.join(lab, "home-lychee"), lab, env))
    if o.deixar:
        input(f"Rust em http://127.0.0.1:{o.porta}, Lychee em http://127.0.0.1:{o.porta + 2}. Enter encerra os dois. ")
    code = subprocess.run([o.lychee, "run", os.path.join(here, "comparar.lych"), f"http://127.0.0.1:{o.porta}", f"http://127.0.0.1:{o.porta + 2}", lab] + (["--tudo"] if o.tudo else [])).returncode
finally:
    for p in running:
        p.kill()
        p.wait()
sys.exit(code)
