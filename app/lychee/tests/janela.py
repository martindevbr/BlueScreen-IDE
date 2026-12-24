# Olha e mexe numa janela por fora, como outro programa faria.
#   python janela.py <pid> lista | dona <hwnd> | filhos <hwnd> | ret <hwnd> | mover <hwnd> x y w h | msg <hwnd> mensagem a b
#                          | posta <hwnd> mensagem a b | foto <hwnd> <arquivo.bmp> | escrever <hwnd> texto | ler <hwnd>
import ctypes as C, ctypes.wintypes as W, struct, sys
u, g = C.windll.user32, C.windll.gdi32
sys.stdout.reconfigure(encoding='utf8')
P = C.c_void_p
u.SetProcessDpiAwarenessContext(P(-4))
for f in (u.GetWindowDC, g.CreateCompatibleDC, g.CreateCompatibleBitmap, g.SelectObject): f.restype = P
for f in (u.SendMessageW, u.PostMessageW): f.argtypes = [P, C.c_uint, P, P]
u.SendMessageW.restype = C.c_ssize_t


def text(h):
    b = C.create_unicode_buffer(600)
    u.GetWindowTextW(P(h), b, 600)
    return b.value


def cls(h):
    b = C.create_unicode_buffer(200)
    u.GetClassNameW(P(h), b, 200)
    return b.value


def pid_of(h):
    p = W.DWORD()
    u.GetWindowThreadProcessId(P(h), C.byref(p))
    return p.value


def children(h):
    out = []
    kind = C.WINFUNCTYPE(C.c_bool, P, P)
    f = kind(lambda x, l: out.append(x) or True)
    if h: u.EnumChildWindows(P(h), f, 0)
    else: u.EnumWindows(f, 0)
    return out


def rect(h):
    r = W.RECT()
    u.GetWindowRect(P(h), C.byref(r))
    return r.left, r.top, r.right - r.left, r.bottom - r.top


def photo(h, path, seen=False):
    # seen: o que está pintado na janela agora; sem isso, ela é que se desenha outra vez
    x, y, w, hh = rect(h)
    dc = u.GetWindowDC(P(h))
    m = g.CreateCompatibleDC(P(dc))
    b = g.CreateCompatibleBitmap(P(dc), w, hh)
    g.SelectObject(P(m), P(b))
    if seen: g.BitBlt(P(m), 0, 0, w, hh, P(dc), 0, 0, 0xCC0020)
    else: u.PrintWindow(P(h), P(m), 2)
    st = (w * 3 + 3) & ~3
    px = C.create_string_buffer(st * hh)
    bi = struct.pack('<IiiHHIIiiII', 40, w, hh, 1, 24, 0, 0, 0, 0, 0, 0)
    g.GetDIBits(P(m), P(b), 0, hh, px, bi, 0)
    open(path, 'wb').write(b'BM' + struct.pack('<IHHI', 54 + st * hh, 0, 0, 54) + bi + px.raw[:st * hh])


if __name__ == '__main__':
    pid, what, a = int(sys.argv[1]), sys.argv[2], sys.argv[3:]
    n = lambda i: int(a[i], 0)
    if what == 'lista':
        for h in children(0):
            if pid_of(h) == pid: print(h, cls(h), int(bool(u.IsWindowVisible(P(h)))), *rect(h), text(h), sep='|')
    elif what == 'filhos':
        for h in children(n(0)): print(h, cls(h), text(h), sep='|')
    elif what == 'ret': print(*rect(n(0)), u.GetWindowLongW(P(n(0)), -16) & 0xffffffff)
    elif what == 'mover': u.SetWindowPos(P(n(0)), None, n(1), n(2), n(3), n(4), 0x14)
    elif what == 'dona':
        u.GetWindow.restype = P
        print(u.GetWindow(P(n(0)), 4) or 0)
    elif what == 'msg': print(u.SendMessageW(n(0), n(1), n(2), n(3)))
    elif what == 'posta': u.PostMessageW(n(0), n(1), n(2), n(3))
    elif what == 'foto': photo(n(0), a[1])
    elif what == 'escrever':
        # letra por letra, como um teclado
        for c in a[1]: u.PostMessageW(n(0), 0x102, ord(c), 0)
    elif what == 'ler':
        b = C.create_unicode_buffer(600)
        u.SendMessageW.argtypes = [P, C.c_uint, P, C.c_wchar_p]
        u.SendMessageW(n(0), 0xD, 600, b)
        print(b.value)
