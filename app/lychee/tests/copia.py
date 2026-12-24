# A área de transferência da estação de testes: copia.py por <texto> | copia.py ver
import ctypes as C, sys
u, k = C.windll.user32, C.windll.kernel32
sys.stdout.reconfigure(encoding='utf8')
k.GlobalAlloc.restype = k.GlobalLock.restype = u.GetClipboardData.restype = C.c_void_p
if not u.OpenClipboard(None): sys.exit('presa')
if sys.argv[1] == 'por':
    u.EmptyClipboard(); t = (sys.argv[2] + '\0').encode('utf-16-le'); h = C.c_void_p(k.GlobalAlloc(2, len(t)))
    C.memmove(C.c_void_p(k.GlobalLock(h)), t, len(t)); k.GlobalUnlock(h); u.SetClipboardData(13, h)
else:
    h = u.GetClipboardData(13); print(C.wstring_at(k.GlobalLock(C.c_void_p(h))) if h else '(vazia)')
u.CloseClipboard()
