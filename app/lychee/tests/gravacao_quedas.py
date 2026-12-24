# O programa morre num instante qualquer enquanto grava: tem de haver sempre um arquivo, e inteiro.
#   python gravacao_quedas.py <gravador.exe> <pasta de trabalho> [mortes]
import json, os, random, shutil, subprocess, sys, time
exe, d = map(os.path.abspath, sys.argv[1:3]); n = int((sys.argv + ['250'])[3]); shutil.rmtree(d, ignore_errors=True); os.makedirs(d); wrong = 0
for mode in ('salvar', 'guardar'):
    f = f'{d}\\{mode}.json'; gone = torn = back = 0; last = 0
    for i in range(n):
        p = subprocess.Popen([exe, f, mode], stderr=subprocess.DEVNULL); time.sleep(.03 + random.random() * .06); p.kill(); p.wait()
        for x in (f, f + '.antes'):
            if not os.path.exists(x): gone += x == f and last > 0; continue
            try: last = json.load(open(x))['n']
            except ValueError: torn += 1
    left = [x for x in os.listdir(d) if x.endswith('.tmp')]; wrong += gone + torn; print(f'{mode}: {n} mortes, sem arquivo {gone}, pela metade {torn}, sobras {len(left)}')
shutil.rmtree(d, ignore_errors=True); sys.exit(1 if wrong else 0)
