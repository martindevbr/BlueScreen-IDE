"""Prova de estilo: abre a página em cada estado de estilos.mjs, fotografa com o estilo de antes e com o de agora e compara
ponto a ponto. Só pela estação de testes:

  python estacao.py python estilos.py [--antes <commit>] [--porta 4860] [--so <parte do nome>]

As fotos ficam em app/target/lab/estilo/prints (<estado>-antes.png, <estado>-agora.png e, se diferem, <estado>-onde.png).
"""
import argparse, json, os, re, shutil, socket, stat, subprocess, sys, time
import juntos  # nada do que se abre aqui sobra
from PIL import Image, ImageChops

here = os.path.dirname(os.path.abspath(__file__))
app = os.path.dirname(os.path.dirname(here))
a = argparse.ArgumentParser()
a.add_argument("--antes", default="lychee")
a.add_argument("--porta", type=int, default=4860)
a.add_argument("--so", default="")
o = a.parse_args()
assert 4800 <= o.porta <= 4899, "porta de teste entre 4800 e 4899"
lab = os.path.join(app, "target", "lab", "estilo")


def writable(remove, path, _):  # os objetos do Git nascem só para leitura
    os.chmod(path, stat.S_IWRITE)
    remove(path)


if os.path.exists(lab):
    shutil.rmtree(lab, onexc=writable)
home, work, shop = (os.path.join(lab, n) for n in ("casa", "amostra", "loja"))
os.makedirs(os.path.join(lab, "prints"))
os.makedirs(work)
KEY = "chave-de-teste-chave-de-teste-chave-de-teste"
env = juntos.limpo(GIT_AUTHOR_DATE="2026-02-03T04:05:06Z", GIT_COMMITTER_DATE="2026-02-03T04:05:06Z", GIT_CONFIG_GLOBAL="NUL")


def git(where, *args):
    return subprocess.run(["git", "-C", where, "-c", "user.name=Ana", "-c", "user.email=ana@exemplo.com", *args], check=True, env=env, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout.decode("utf8")


def write(where, **files):
    for name, text in files.items():
        path = os.path.join(where, name.replace("__", "/").replace("_", "."))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf8", newline="\n") as f:
            f.write(text)


# o estilo de antes: os arquivos que o index.html daquele commit chamava, na ordem
top = git(here, "rev-parse", "--show-toplevel").strip()
page = git(top, "show", f"{o.antes}:app/wwwroot/index.html")
before = [git(top, "show", f"{o.antes}:app/wwwroot/{n}") for n in re.findall(r'<link rel="stylesheet" href="((?!vendor/)[^"]+)"', page)]
# defeitos do estilo de antes já consertados: escondidos pelo JavaScript, estes continuavam na tela
before.append("#diffInfo[hidden], #netApp[hidden], #netPlain[hidden], .cfg-pane .netp[hidden] { display: none; }")
with open(os.path.join(lab, "antes.json"), "w", encoding="utf8") as f:
    json.dump(before, f)

# um projeto com um pouco de tudo: histórico, alterações, dependências que faltam, imagem, Markdown e um arquivo grande
js = "// soma\nfunction soma(a, b) {\n  return a + b;\n}\nmodule.exports = { soma };\n"
write(work, README_md="# Amostra\n\nUm projeto **de mentira** com `código`, [link](https://exemplo.invalid) e lista:\n\n- um\n- dois\n\n> citação\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nsoma(1, 2)\n```\n",
      package_json='{ "name": "amostra", "scripts": { "build": "node src/app.js", "test": "node --test" }, "dependencies": { "nada-disso": "1.0.0" } }\n', src__app_js=js, src__util_js="exports.dois = 2;\n", notas_txt="um\ndois\n", docs__guia_md="# Guia\n\ntexto\n")
git(work, "init", "-q", "-b", "main")
for n in range(4):
    write(work, src__app_js=js + "// versão %d\n" % n)
    git(work, "add", ".")
    git(work, "commit", "-qm", ["Primeira versão", "Soma com nome comprido o bastante para ser cortado com reticências na lista", "Ajusta a soma", "Mais um passo"][n])
git(work, "branch", "outra")
write(work, src__app_js=js + "// mudou\nsoma(1, 2);\n", novo_txt="novo\n", grande_log="".join("%d linha comprida de registro com texto\n" % n for n in range(60000)))
os.remove(os.path.join(work, "notas.txt"))
shutil.copy(os.path.join(app, "wwwroot", "icons", "apple-touch-icon.png"), os.path.join(work, "foto.png"))
shutil.copytree(os.path.join(here, "falsos", "loja"), os.path.join(shop, "plugins"))
git(shop, "init", "-q")
git(shop, "add", ".")
git(shop, "commit", "-qm", "loja")
shutil.copytree(os.path.join(here, "falsos", "plugins"), os.path.join(home, "plugins"))

env.update(BLUESCREEN_CHAVE=KEY, BLUESCREEN_PORT=str(o.porta), BLUESCREEN_LAN_PORT=str(o.porta + 1), BLUESCREEN_HOME=home, BLUESCREEN_SEM_LIXEIRA=lab, BLUESCREEN_PLUGIN_REPO=shop, BLUESCREEN_AUTOMATION_FILE=os.path.join(home, "automation.json"))
code = 1
log = open(os.path.join(lab, "nucleo.log"), "wb")
core = subprocess.Popen([os.path.join(app, "target", "lychee", "bluescreen.exe"), lab, "--no-open", "--web"], env=env, stdout=log, stderr=log, stdin=subprocess.DEVNULL)
try:
    for _ in range(100):
        with socket.socket() as s:
            if s.connect_ex(("127.0.0.1", o.porta)) == 0:
                break
        time.sleep(0.1)
    code = subprocess.run(["node", os.path.join(here, "estilos.mjs"), str(o.porta), "1280", "e", o.so], env=juntos.limpo(LAB=lab, BLUESCREEN_CHAVE=KEY)).returncode
finally:
    core.kill()
    core.wait()
equal, other = 0, []
prints = os.path.join(lab, "prints")
for n in sorted(os.listdir(prints)):
    if not n.endswith("-antes.png"):
        continue
    name = n[2:-10]
    x, y = (Image.open(os.path.join(prints, f"e-{name}-{w}.png")).convert("RGB") for w in ("antes", "agora"))
    where = ImageChops.difference(x, y).getbbox() if x.size == y.size else "tamanho"
    if not where:
        equal += 1
        continue
    if where != "tamanho":
        ImageChops.difference(x, y).point(lambda v: 255 if v else 0).save(os.path.join(prints, f"e-{name}-onde.png"))
    other.append(f"{name} {where}")
print(f"fotos iguais: {equal} de {equal + len(other)}", *other, sep="\n  ")
sys.exit(code or bool(other))
