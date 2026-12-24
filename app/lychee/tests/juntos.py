"""Quem importa isto leva consigo tudo o que abriu: se o teste acabar de qualquer jeito, até morto de fora, o Windows
encerra os filhos dele. Um programa esquecido aberto deixa o computador da pessoa lento."""
import ctypes as C
import os

k = C.WinDLL("kernel32", use_last_error=True)
k.CreateJobObjectW.restype = k.GetCurrentProcess.restype = C.c_void_p
job = k.CreateJobObjectW(None, None)
info = (C.c_byte * 144)()  # JOBOBJECT_EXTENDED_LIMIT_INFORMATION; LimitFlags no byte 16
C.memmove(C.byref(info, 16), C.byref(C.c_uint32(0x2000)), 4)  # encerrar ao fechar
if not k.SetInformationJobObject(C.c_void_p(job), 9, C.byref(info), 144) or not k.AssignProcessToJobObject(C.c_void_p(job), C.c_void_p(k.GetCurrentProcess())):
    raise OSError(C.get_last_error(), "não deu para juntar os programas do teste")


def clean(**more):
    """O ambiente com que um núcleo de teste nasce: só o que o Windows precisa e o que é do BlueScreen."""
    return {**{k: v for k, v in os.environ.items() if k.upper() in ("PATH", "SYSTEMROOT", "TEMP", "USERPROFILE") or k.upper().startswith("BLUESCREEN_")}, **more}
