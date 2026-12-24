# Toda caixa mostra os botões inteiros, dentro dela, em qualquer escala e altura de tela; e quem anda com Tab vê onde está.
# Só dentro de estacao.py: as caixas abrem na tela dela (fora de qualquer tela o Windows nem pede que se desenhem).
#   python estacao.py python caixas.py <caixas.exe> <pasta das fotos> [rapido]
import ctypes as C, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import janela as j
from PIL import Image
sys.stdout.reconfigure(encoding='utf8')
exe, out = os.path.abspath(sys.argv[1]), sys.argv[2]; os.makedirs(out, exist_ok=True); P = C.c_void_p; bad = 0; n = 0
KINDS = ['token', 'basic', 'domain', 'apiKeySecret', 'oauthClient', 'aws', 'database', 'connectionString', 'webhook', 'sshKey', 'certificate', 'pin', 'text', 'tudo', 'confirmar', 'destinos', 'pergunta']
class G(C.Structure): _fields_ = [('n', C.c_uint), ('f', C.c_uint)] + [(x, P) for x in ('active', 'focus', 'capture', 'menu', 'move', 'caret')] + [('r', C.c_long * 4)]
def focus(h):
    g = G(); g.n = C.sizeof(g); j.u.GetGUIThreadInfo(j.u.GetWindowThreadProcessId(P(h), None), C.byref(g)); return g.focus
def client(h):
    r = (C.c_long * 4)(); j.u.GetClientRect(P(h), r); p = (C.c_long * 2)(0, 0); j.u.ClientToScreen(P(h), p); return p[0], p[1], p[0] + r[2], p[1] + r[3]
def rect(h): x, y, w, t = j.rect(h); return x, y, x + w, y + t
def inside(a, b): return a[0] >= b[0] and a[1] >= b[1] and a[2] <= b[2] and a[3] <= b[3]
def parent(h): j.u.GetParent.restype = P; return j.u.GetParent(P(h))
def key(h, vk): j.u.PostMessageW(h, 0x100, vk, 0); j.u.PostMessageW(h, 0x101, vk, 0)
def frames_of(im, kids, panel, view, ox, oy):
    frames = [k for k in kids if k[4] == panel[0] and k[1] == 'Button' and not k[2]]; looks = set()
    for k in frames:
        y = (max(k[3][1], view[1]) + min(k[3][3], view[3])) // 2
        if y <= view[1] + 2 or y >= view[3] - 2 or k[3][3] < view[1]: continue
        row = [im.getpixel((k[3][0] - ox + x, y - oy)) for x in range(7)]; looks.add(tuple(row))
    return looks
def one(kind, theme, scale, room, walk=False):
    global bad, n; n += 1; what = f'{kind} {theme} {scale * 100 // 96}% altura {room or "inteira"}'; errs = []
    p = subprocess.Popen([exe, kind, theme, str(scale), str(room)] + ['na-tela'], stdout=subprocess.DEVNULL)
    try:
        h = None; t = time.time()
        while not h and time.time() - t < 8:
            h = next((x for x in j.children(0) if j.pid_of(x) == p.pid and j.cls(x) == 'BlueScreenDialogo' and j.u.IsWindowVisible(P(x))), None); time.sleep(.02)
        if not h: return [what + ': não abriu']
        j.u.GetWindowLongPtrW.restype = C.c_ssize_t; time.sleep(.1); box = client(h); kids = [(x, j.cls(x), j.text(x), rect(x), parent(x)) for x in j.children(h)]; panel = next(k for k in kids if k[1] == 'BlueScreenDialogo')
        foot = [k for k in kids if k[4] == h and k[1] == 'Button' and k[2]]
        if len(foot) != 2: errs.append(f'{len(foot)} botões')
        # antes de qualquer foto: cada peça que se desenha já se desenhou?
        port = client(panel[0])
        for k in kids:
            t = time.time()
            if k[4] == panel[0] and (k[3][1] >= port[3] - 8 * scale // 96 or k[3][3] <= port[1]): continue  # rolada para fora: só a beirada dela, ou nada, se vê
            while k[1] == 'Button' and not j.u.GetWindowLongPtrW(P(k[0]), -21) & 128 and time.time() - t < 1: time.sleep(.01)
            if k[1] == 'Button' and not j.u.GetWindowLongPtrW(P(k[0]), -21) & 128: errs.append(f'peça "{k[2]}" nunca se desenhou')
        for k in foot:
            if not inside(k[3], box): errs.append(f'botão {k[2]} fora: {k[3]} de {box}')
            if k[3][1] < panel[3][3]: errs.append(f'botão {k[2]} por cima do conteúdo')
            if k[3][2] - k[3][0] < 90 * scale // 96: errs.append('botão estreito')
        if len(foot) == 2 and not (foot[0][3][0] >= foot[1][3][2] or foot[1][3][0] >= foot[0][3][2]): errs.append('botões um no outro')
        if room and rect(h)[3] - rect(h)[1] > room: errs.append(f'mais alta que a tela: {rect(h)[3] - rect(h)[1]}')
        scrolls = bool(j.u.GetWindowLongW(P(panel[0]), -16) & 0x200000); view = client(panel[0])
        for k in kids:
            if k[4] != panel[0]: continue
            if k[3][0] < view[0] or k[3][2] > view[2]: errs.append(f'{k[1]} "{k[2][:20]}" passa dos lados')
            if not scrolls and not inside(k[3], view): errs.append(f'{k[1]} "{k[2][:20]}" cortado')
        looks = set(); name = f'{out}/{kind}-{theme}-{scale * 100 // 96}-{room or "inteira"}'; accent = (0x3d, 0x7e, 0xf5) if theme == 'escuro' else (0x2f, 0x6f, 0xe0); ox, oy = j.rect(h)[:2]
        # fora de uma tela de verdade o Windows às vezes entrega a foto antes de compor as peças; botão que nunca aparece é erro
        for again in range(8):
            j.photo(h, name + '.bmp'); im = Image.open(name + '.bmp').convert('RGB'); os.remove(name + '.bmp')
            if all(len(im.crop((k[3][0] - ox, k[3][1] - oy, k[3][2] - ox, k[3][3] - oy)).getcolors(1 << 20)) >= 6 for k in foot) and len(looks := frames_of(im, kids, panel, view, ox, oy)) < 2: break
            time.sleep(.1)
        im.save(name + '.png')
        if foot and not any(sum(q for q, v in im.crop((k[3][0] - ox, k[3][1] - oy, k[3][2] - ox, k[3][3] - oy)).getcolors(1 << 20) if v == accent) > 500 * (scale / 96) ** 2 for k in foot): errs.append('nenhum botão principal pintado')
        if len(looks) > 1: errs.append(f'molduras diferentes: {len(looks)}')
        if walk:
            first = None
            for step in range(24):
                f = focus(h)
                if f in (None, first): break
                first = first or f; r = rect(f); area = view if parent(f) == panel[0] else box; tall = r[3] - r[1] > area[3] - area[1]
                t = time.time()
                while not tall and not inside(r, area) and time.time() - t < 1.5: time.sleep(.03); r = rect(f)
                if not tall and not inside(r, area): errs.append(f'Tab {step}: {j.cls(f)} "{j.text(f)}" fora da vista')
                key(f, 9); time.sleep(.05)
            if step < 1: errs.append('Tab não anda')
        j.u.PostMessageW(h, 0x10, 0, 0); p.wait(5)
    finally:
        if p.poll() is None: p.kill()
    bad += bool(errs); return [f'{what}: {e}' for e in errs]
def say(l):
    for x in l: print(x, flush=True)
quick = len(sys.argv) > 3
for kind in KINDS:
    for theme in ('escuro', 'claro'):
        for scale in ((96,) if quick else (96, 120, 144, 192)):
            for room in ((0, 480) if quick else (0, 480, 700)): say(one(kind, theme, scale, room))
for kind in KINDS:
    for scale, room in ((96, 0), (96, 420), (192, 700)): say(one(kind, 'escuro', scale, room, True))
print(f'{n} caixas, {bad} com problema'); sys.exit(1 if bad else 0)
