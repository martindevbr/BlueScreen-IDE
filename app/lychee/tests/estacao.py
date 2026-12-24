# Roda um comando numa estação de janelas à parte: outra tela, outra área de transferência, nenhum foco tirado de quem
# está no computador.   python estacao.py <comando...>
import ctypes as C, subprocess, sys
u = C.windll.user32
u.CreateWindowStationW.restype = u.CreateDesktopW.restype = C.c_void_p
s = u.CreateWindowStationW(None, 0, 0x37F, None)
if not s or not u.SetProcessWindowStation(C.c_void_p(s)): sys.exit('sem estação: %d' % C.GetLastError())
d = u.CreateDesktopW('teste', None, None, 0, 0x1FF, None)
if not d or not u.SetThreadDesktop(C.c_void_p(d)): sys.exit('sem área: %d' % C.GetLastError())
b = C.create_unicode_buffer(256)
u.GetUserObjectInformationW(C.c_void_p(s), 2, b, 512, None)
si = subprocess.STARTUPINFO()
si.lpDesktop = b.value + '\\teste'
sys.exit(subprocess.call(sys.argv[1:], startupinfo=si))
