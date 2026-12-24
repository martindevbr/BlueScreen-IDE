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
k = C.windll.kernel32
k.CreateMutexW.restype = k.CreateJobObjectW.restype = k.GetCurrentProcess.restype = C.c_void_p
# um navegador de teste por vez neste PC: quem chega depois espera a sua vez
turn = k.CreateMutexW(None, False, 'bluescreen-navegador-de-teste')
if k.WaitForSingleObject(C.c_void_p(turn), 900000) not in (0, 0x80): sys.exit('outro teste com navegador não acabou em 15 minutos')
# tudo o que o comando abrir acaba junto com este programa, também se ele falhar ou for morto
job, limits = C.c_void_p(k.CreateJobObjectW(None, None)), (C.c_uint32 * 36)()
limits[4] = 0x2000
if not k.SetInformationJobObject(job, 9, limits, 144) or not k.AssignProcessToJobObject(job, C.c_void_p(k.GetCurrentProcess())): sys.exit('sem grupo: %d' % C.GetLastError())
si = subprocess.STARTUPINFO()
si.lpDesktop = b.value + '\\teste'
sys.exit(subprocess.call(sys.argv[1:], startupinfo=si))
