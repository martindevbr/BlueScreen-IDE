# Uma DLL do Windows copiada para o lado do programa: ele carrega a do Windows ou a plantada?
#   python plantadas.py <programa.exe> <pasta vazia> [argumentos]
import ctypes as C, ctypes.wintypes as W, os, shutil, subprocess, sys, time
import juntos
exe, d = sys.argv[1], sys.argv[2]; os.makedirs(d, exist_ok=True); shutil.copy(exe, d); me = os.path.join(d, os.path.basename(exe))
sysdir = os.path.join(os.environ['SystemRoot'], 'System32')
k, ps = C.windll.kernel32, C.windll.psapi; k.OpenProcess.restype = C.c_void_p
def mods(pid):
    h = C.c_void_p(k.OpenProcess(0x410, 0, pid)); a = (C.c_void_p * 1024)(); n = W.DWORD(); ps.EnumProcessModulesEx(h, a, C.sizeof(a), C.byref(n), 3); out = []
    for m in a[:n.value // 8]:
        b = C.create_unicode_buffer(600); ps.GetModuleFileNameExW(h, C.c_void_p(m), b, 600); out.append(b.value)
    return out
def go():
    p = subprocess.Popen([me, *sys.argv[3:]], cwd=d, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(3); m = mods(p.pid) if p.poll() is None else None; p.kill(); p.wait(); return m
first = go(); names = sorted({os.path.basename(m).lower() for m in first if m.lower().startswith(sysdir.lower())}); print(len(names), 'DLLs do Windows em uso')
for n in names + ['version.dll', 'winhttp.dll', 'uxtheme.dll', 'textshaping.dll', 'propsys.dll', 'msimg32.dll']:
    if n not in ('ntdll.dll', 'kernel32.dll', 'kernelbase.dll'):
        try: shutil.copy(os.path.join(sysdir, n), d)
        except OSError: pass
bad = [m for m in go() or ['não abriu'] if m.lower().startswith(d.lower().replace('/', '\\')) and not m.lower().endswith('.exe')]
print('carregadas da pasta do programa:', [os.path.basename(b) for b in bad] or 'nenhuma'); sys.exit(1 if bad else 0)
