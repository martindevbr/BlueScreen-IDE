"""PostgreSQL e sshd só nossos, para tests/de_verdade.lych: pastas temporárias, em 127.0.0.1, sem mexer no que é do sistema.

    wsl -d parrot -- python3 servidores_wsl.py PASTA PORTA_PG PORTA_SSH SEGUNDOS

Deixa em PASTA a chave do cliente (com a senha "frase secreta") e pronto.txt. Encerra sozinho depois de SEGUNDOS, ou
quando PASTA/fim.txt aparecer.
"""
import getpass
import glob
import os
import resource
import shutil
import signal
import subprocess
import sys
import tempfile
import time

out, pg, ssh, limit = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
resource.setrlimit(resource.RLIMIT_AS, (4 << 30, 4 << 30))
home = tempfile.mkdtemp(prefix=".bs-prova-", dir=os.path.expanduser("~"))
data = home + "/data"
bin_ = sorted(glob.glob("/usr/lib/postgresql/*/bin"))[-1]
sshd = None


def run(*cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, cwd=home)
    if r.returncode:
        raise RuntimeError(f"{cmd[0]}: {r.stdout[-800:]}{r.stderr[-800:]}")
    return r.stdout


def stop(*_):
    signal.signal(signal.SIGTERM, signal.SIG_IGN)
    sys.exit(1)


signal.signal(signal.SIGTERM, stop)
try:
    run(bin_ + "/initdb", "-D", data, "-U", "postgres", "-A", "trust", "--no-sync", "-E", "UTF8", "--locale=C.UTF-8")
    with open(data + "/pg_hba.conf", "w") as f:
        f.write("local all all trust\nhost all app 127.0.0.1/32 scram-sha-256\n")
    with open(data + "/postgresql.conf", "a") as f:
        f.write(f"listen_addresses='127.0.0.1'\nport={pg}\nunix_socket_directories='{home}'\nfsync=off\nshared_buffers=32MB\nmax_connections=20\n")
    with open(home + "/start", "w") as f:
        subprocess.run([bin_ + "/pg_ctl", "-D", data, "-w", "-l", home + "/log", "start"], stdout=f, stderr=f, check=True)
    sql = lambda text: run(bin_ + "/psql", "-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", home, "-p", str(pg), "-U", "postgres", "-d", "postgres", "-c", text)
    sql("create user app password 's3nha @/b'")
    sql("create database loja owner app")

    run("ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", home + "/host")
    run("ssh-keygen", "-q", "-t", "ed25519", "-N", "frase secreta", "-f", home + "/cliente")
    shutil.copy(home + "/cliente.pub", home + "/aceitas")
    shutil.copyfile(home + "/cliente", out + "/cliente")
    with open(home + "/sshd_config", "w") as f:
        f.write(f"Port {ssh}\nListenAddress 127.0.0.1\nHostKey {home}/host\nAuthorizedKeysFile {home}/aceitas\nPidFile {home}/sshd.pid\nStrictModes no\nUsePAM no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nSubsystem sftp internal-sftp\n")
    log = open(home + "/sshd.log", "w")
    sshd = subprocess.Popen(["/usr/sbin/sshd", "-D", "-e", "-f", home + "/sshd_config"], stdout=log, stderr=log)
    time.sleep(0.5)
    if sshd.poll() is not None:
        raise RuntimeError("sshd: " + open(home + "/sshd.log").read()[-800:])
    with open(out + "/pronto.txt", "w") as f:
        f.write(getpass.getuser() + "\n" + home + "\n")
    until = time.time() + limit
    while time.time() < until and not os.path.exists(out + "/fim.txt"):
        time.sleep(0.3)
finally:
    if sshd:
        sshd.terminate()
        sshd.wait()
    subprocess.run([bin_ + "/pg_ctl", "-D", data, "-w", "-m", "immediate", "stop"], capture_output=True)
    shutil.rmtree(home, ignore_errors=True)
