#!/usr/bin/env python3
"""
Ogeo: arranque con un clic.

Dale play (o ejecuta `python run.py`) y se abre la app en el navegador.
Solo necesita Node.js 18 o superior instalado: https://nodejs.org
No instala nada ni requiere `npm install`.

Opciones:
  python run.py --puerto 9000   usar otro puerto
  python run.py --no-abrir      no abrir el navegador
  python run.py --sin-recarga   no reiniciar el servidor al guardar cambios
"""

import argparse
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
NODE_MINIMO = 18


def salir(mensaje: str) -> None:
    print(f"\n  ✖ {mensaje}\n")
    try:
        input("  Presiona Enter para cerrar…")
    except EOFError:
        pass
    sys.exit(1)


def verificar_node() -> tuple:
    node = shutil.which("node")
    if not node:
        salir("No encontré Node.js. Instálalo (versión LTS) desde https://nodejs.org y vuelve a intentar.")
    version = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
    try:
        mayor = int(version.lstrip("v").split(".")[0])
    except ValueError:
        mayor = 0
    if mayor < NODE_MINIMO:
        salir(f"Tienes Node {version}; Ogeo necesita Node {NODE_MINIMO} o superior. Actualízalo en https://nodejs.org")
    partes = (version.lstrip("v").split(".") + ["0", "0"])[:2]
    acepta_watch = (int(partes[0]), int(partes[1])) >= (18, 11)
    return node, acepta_watch


def preparar_env() -> None:
    env, ejemplo = RAIZ / ".env", RAIZ / ".env.example"
    if not env.exists() and ejemplo.exists():
        shutil.copy(ejemplo, env)
        print("  • Creé el archivo .env a partir de .env.example (modo demo hasta que pongas una clave).")


def _valor_env(clave: str) -> str:
    """Lee una variable del entorno o del .env (sin cargar dependencias)."""
    if os.environ.get(clave):
        return os.environ[clave]
    env = RAIZ / ".env"
    if env.exists():
        for linea in env.read_text(encoding="utf-8").splitlines():
            limpia = linea.strip()
            if limpia.startswith(f"{clave}="):
                valor = limpia.split("=", 1)[1].strip().strip('"').strip("'")
                return valor
    return ""


def avisar_almacenamiento() -> None:
    """Dice si Ogeo usará Supabase o archivos locales, para que no haya sorpresas."""
    if _valor_env("SUPABASE_URL") and _valor_env("SUPABASE_SERVICE_ROLE_KEY"):
        print("  • Datos: Supabase (tabla observaciones + bucket de fotos).")
    else:
        print("  • Datos: archivos locales en data/ (pon SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para usar Supabase).")


def puerto_libre(puerto: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(("127.0.0.1", puerto)) != 0


def esperar_servidor(url: str, proceso: subprocess.Popen, segundos: int = 20) -> bool:
    limite = time.time() + segundos
    while time.time() < limite:
        if proceso.poll() is not None:
            return False
        try:
            with urllib.request.urlopen(url, timeout=1):
                return True
        except Exception:
            time.sleep(0.3)
    return False


def detener(proceso: subprocess.Popen) -> None:
    if proceso.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(proceso.pid)], capture_output=True)
    else:
        proceso.terminate()
        try:
            proceso.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proceso.kill()


def main() -> None:
    parser = argparse.ArgumentParser(description="Arranca Ogeo en localhost.")
    parser.add_argument("--puerto", type=int, default=None)
    parser.add_argument("--no-abrir", action="store_true")
    parser.add_argument("--sin-recarga", action="store_true")
    args = parser.parse_args()

    print("\n  Ogeo · Mapea lo que ves\n")
    node, acepta_watch = verificar_node()
    preparar_env()
    avisar_almacenamiento()

    puerto = args.puerto or int(os.environ.get("PORT", 0) or 0) or 8787
    if not puerto_libre(puerto):
        salir(f"El puerto {puerto} ya está en uso. ¿Ogeo ya está abierto? Ciérralo o usa: python run.py --puerto 9000")

    entorno = {**os.environ, "PORT": str(puerto)}
    comando = [node]
    if acepta_watch and not args.sin_recarga:
        comando.append("--watch")  # se reinicia solo al editar archivos del servidor
    comando.append(str(RAIZ / "server" / "index.js"))

    proceso = subprocess.Popen(comando, cwd=RAIZ, env=entorno)
    url = f"http://localhost:{puerto}"

    if not esperar_servidor(f"{url}/api/estado", proceso):
        detener(proceso)
        salir("El servidor no arrancó. Revisa los mensajes de arriba.")

    print("  Cierra esta ventana o presiona Ctrl+C para detener Ogeo.\n")
    if not args.no_abrir:
        webbrowser.open(url)

    signal.signal(signal.SIGINT, lambda *_: (detener(proceso), print("\n  Ogeo se detuvo. ¡Hasta pronto!\n"), sys.exit(0)))
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, lambda *_: (detener(proceso), sys.exit(0)))

    try:
        proceso.wait()
    except KeyboardInterrupt:
        detener(proceso)
        print("\n  Ogeo se detuvo. ¡Hasta pronto!\n")


if __name__ == "__main__":
    main()
