"""Quem importa isto leva consigo tudo o que abriu: se o teste acabar de qualquer jeito, até morto de fora, o Windows
encerra os filhos dele. Um programa esquecido aberto deixa o computador da pessoa lento."""
import ctypes as C

k = C.WinDLL("kernel32", use_last_error=True)
k.CreateJobObjectW.restype = k.GetCurrentProcess.restype = C.c_void_p
job = k.CreateJobObjectW(None, None)
info = (C.c_byte * 144)()  # JOBOBJECT_EXTENDED_LIMIT_INFORMATION; LimitFlags no byte 16
C.memmove(C.byref(info, 16), C.byref(C.c_uint32(0x2000)), 4)  # encerrar ao fechar
if not k.SetInformationJobObject(C.c_void_p(job), 9, C.byref(info), 144) or not k.AssignProcessToJobObject(C.c_void_p(job), C.c_void_p(k.GetCurrentProcess())):
    raise OSError(C.get_last_error(), "não deu para juntar os programas do teste")

# Um núcleo de teste nunca herda as chaves de quem roda o teste: do ambiente ficam só estas e as do BlueScreen. As de
# PARAMS são dos próprios testes e não chegam ao núcleo.
import os

KEEP = ("PATH", "SYSTEMROOT", "SYSTEMDRIVE", "TEMP", "USERPROFILE")
PARAMS = ("LAB", "LYCHEE_HOST", "LYCHEE_PKG", "PROVA", "AGENTE", "WV", "LISTA")


def limpo(**more):
    return dict({k: v for k, v in os.environ.items() if k.upper() in KEEP or k.upper().startswith("BLUESCREEN_")}, **more)


# Os pacotes baixados ficam ao lado de LOCALAPPDATA, que sai do ambiente.
if os.environ.get("LOCALAPPDATA"):
    os.environ.setdefault("LYCHEE_PKG", os.path.join(os.environ["LOCALAPPDATA"], "lychee", "pkg"))
for name in list(os.environ):
    if name.upper() not in KEEP + PARAMS and not name.upper().startswith("BLUESCREEN_"):
        del os.environ[name]
