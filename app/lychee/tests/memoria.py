# Procura um texto na memória de um processo, em UTF-8 e UTF-16.   python memoria.py <pid> <texto>   -> quantas vezes
import ctypes as C, sys
k = C.windll.kernel32
k.OpenProcess.restype = C.c_void_p
class M(C.Structure): _fields_ = [('base', C.c_void_p), ('ab', C.c_void_p), ('ap', C.c_uint32), ('part', C.c_uint16), ('size', C.c_size_t), ('state', C.c_uint32), ('prot', C.c_uint32), ('type', C.c_uint32)]
h = C.c_void_p(k.OpenProcess(0x410, 0, int(sys.argv[1])))
a, m, n = 0, M(), {'utf8': 0, 'utf16': 0}
while k.VirtualQueryEx(h, C.c_void_p(a), C.byref(m), C.sizeof(m)):
    if m.state == 0x1000 and not m.prot & 0x101:
        b = C.create_string_buffer(m.size); got = C.c_size_t()
        if k.ReadProcessMemory(h, C.c_void_p(a), b, C.c_size_t(m.size), C.byref(got)):
            n['utf8'] += b.raw.count(sys.argv[2].encode()); n['utf16'] += b.raw.count(sys.argv[2].encode('utf-16-le'))
    a += m.size
    if a >= 1 << 47: break
print(n['utf8'], n['utf16'])
