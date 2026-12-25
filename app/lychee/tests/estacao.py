# Roda um comando numa estação de janelas à parte: outra tela, outra área de transferência, nenhum foco tirado de quem
# está no computador.   python estacao.py <comando...>
import ctypes as C, subprocess, sys, time
import juntos  # tudo o que o comando abrir acaba junto com este programa, também se ele falhar ou for morto
u = C.windll.user32
u.CreateWindowStationW.restype = u.CreateDesktopW.restype = C.c_void_p
s = u.CreateWindowStationW(None, 0, 0x37F, None)
if not s or not u.SetProcessWindowStation(C.c_void_p(s)): sys.exit('sem estação: %d' % C.GetLastError())
d = u.CreateDesktopW('teste', None, None, 0, 0x1FF, None)
if not d or not u.SetThreadDesktop(C.c_void_p(d)): sys.exit('sem área: %d' % C.GetLastError())
b = C.create_unicode_buffer(256)
u.GetUserObjectInformationW(C.c_void_p(s), 2, b, 512, None)
k = C.windll.kernel32
k.CreateMutexW.restype = C.c_void_p
# no máximo dois navegadores de teste neste PC, contando todos os que trabalham nele: quem chega depois espera a sua vez
turns = (C.c_void_p * 2)(*[k.CreateMutexW(None, False, 'bluescreen-navegador-de-teste' + x) for x in ('', '-2')])
if k.WaitForMultipleObjects(2, turns, False, 900000) not in (0, 1, 0x80, 0x81): sys.exit('os outros testes com navegador não acabaram em 15 minutos')
began = time.monotonic()
si = subprocess.STARTUPINFO()
si.lpDesktop = b.value + '\\teste'
code = subprocess.call(sys.argv[1:], startupinfo=si, creationflags=0x4000)  # prioridade baixa: quem usa o PC vem antes
if time.monotonic() - began > 240: print('estacao: %d s com o navegador; divida este teste, os outros esperam' % (time.monotonic() - began), file=sys.stderr)
sys.exit(code)
