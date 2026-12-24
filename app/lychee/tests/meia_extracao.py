# O programa morre num instante qualquer enquanto extrai uma versão por cima de outra já pronta: o que fica dito pronto
# tem de estar inteiro.   python meia_extracao.py <preparar.exe> <pacote.zip> <pasta de trabalho>
import os, random, shutil, subprocess, sys, time
exe, z, d = map(os.path.abspath, sys.argv[1:4]); say = lambda *a: subprocess.run([exe, *a], capture_output=True, text=True, check=True).stdout.strip().split('|')
shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
t = time.time(); whole = say('por', d, z, '3.0.1')[1]; span = time.time() - t; bad = 0; seen = {}
for i in range(60):
    say('por', d, z, '3.0.1'); p = subprocess.Popen([exe, 'por', d, z, '3.0.2'], stdout=subprocess.DEVNULL); time.sleep(random.random() * span * 1.1); p.kill(); p.wait()
    v, n = say('ver', d); seen[v or 'nada'] = seen.get(v or 'nada', 0) + 1
    if v and n != whole: bad += 1; print(f'dito pronto {v} com {n} de {whole} arquivos')
print(f'60 mortes em até {span:.2f} s; ficou pronto: {seen}; pela metade: {bad}'); shutil.rmtree(d, ignore_errors=True); sys.exit(1 if bad else 0)
