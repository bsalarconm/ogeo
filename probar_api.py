#!/usr/bin/env python3
"""
Diagnóstico de la API de Ogeo.

Comprueba, uno por uno, que el servidor responde y que sus rutas funcionan.
Útil cuando la web móvil "no hace nada" y no sabes si el problema es
el servidor, la red del celular o la configuración de la IA.

Uso:
  python probar_api.py                     prueba http://localhost:8787
  python probar_api.py --url http://192.168.1.50:8787   prueba desde/para el celular
  python probar_api.py --puerto 9000       otro puerto en localhost
  python probar_api.py --analizar          además envía una foto de prueba a /api/analizar
  python probar_api.py --gemini            habla DIRECTO con Gemini (sin pasar por el servidor Node)
  python probar_api.py --costo             estima el costo de una llamada con imagen tipo Ogeo
  python probar_api.py --modelos           compara qué modelos funcionan y cuánto cuesta cada uno

Pista: si quieres probar lo mismo que ve tu celular, ejecútalo con --url usando
la IP de red que imprime Ogeo al arrancar ("En tu red (celular): http://...").

Si la app falla con "fetch failed", usa --gemini: eso prueba la clave y el modelo
directamente contra Google y te dice el error exacto, sin el servidor de por medio.

Con --gemini y --costo, además del resultado se muestra cuántos tokens gastó la
llamada y cuánto cuesta en USD (y COP), con una proyección a 100/1.000/10.000 llamadas.
Los precios están en la tabla PRECIOS_USD_POR_MILLON; ajústala si Google los cambia.
"""

import argparse
import json
import os
import socket
import sys
import urllib.error
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent

# Precios de la API de Gemini en USD por 1 millón de tokens (tarifa pagada).
# Fuente: https://ai.google.dev/gemini-api/docs/pricing
# Si Google cambia precios o usas otro modelo, ajusta esta tabla.
PRECIOS_USD_POR_MILLON = {
    "gemini-3.8-flash": {"entrada": 0.75, "salida": 3.75, "cacheada": 0.075},
    "gemini-3.8-flash-lite": {"entrada": 0.10, "salida": 0.40, "cacheada": 0.025},
    "gemini-flash-lite-latest": {"entrada": 0.10, "salida": 0.40, "cacheada": 0.025},
    "gemini-2.5-flash": {"entrada": 0.30, "salida": 2.50, "cacheada": 0.075},
    "gemini-2.5-flash-lite": {"entrada": 0.10, "salida": 0.40, "cacheada": 0.025},
}

# Modelos candidatos a probar con --modelos, de más barato (lite) a más caro.
MODELOS_CANDIDATOS = [
    "gemini-2.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash-lite",
    "gemini-2.5-flash",
    "gemini-3.8-flash",
]
# Modelo a usar si el que tienes no está en la tabla (tarifa de referencia).
PRECIO_POR_DEFECTO = {"entrada": 0.75, "salida": 3.75, "cacheada": 0.075}

# Tasa de cambio aproximada para mostrar también en pesos colombianos (COP).
# Es solo una referencia; ajústala si quieres un número más exacto.
COP_POR_USD = 4000


def precios_de(modelo):
    """Devuelve la tabla de precios del modelo, o la de referencia si no está."""
    for clave, tarifa in PRECIOS_USD_POR_MILLON.items():
        if modelo.startswith(clave):
            return tarifa
    return PRECIO_POR_DEFECTO


def calcular_costo(modelo, uso):
    """Calcula el costo en USD a partir del bloque usageMetadata de Gemini.

    uso: el diccionario 'usageMetadata' de la respuesta de la API.
    Devuelve (costo_usd, desglose_texto).
    """
    tarifa = precios_de(modelo)
    entrada = uso.get("promptTokenCount", 0) or 0
    salida = uso.get("candidatesTokenCount", 0) or 0
    # Algunos modelos reportan tokens de "razonamiento" aparte; cuentan como salida.
    pensamiento = uso.get("thoughtsTokenCount", 0) or 0
    cacheada = uso.get("cachedContentTokenCount", 0) or 0

    entrada_sin_cache = max(0, entrada - cacheada)
    costo = (
        entrada_sin_cache / 1_000_000 * tarifa["entrada"]
        + cacheada / 1_000_000 * tarifa["cacheada"]
        + (salida + pensamiento) / 1_000_000 * tarifa["salida"]
    )
    desglose = (
        f"entrada {entrada} tok, salida {salida} tok"
        + (f", pensamiento {pensamiento} tok" if pensamiento else "")
        + (f", cacheada {cacheada} tok" if cacheada else "")
    )
    return costo, desglose


def mostrar_costo(modelo, uso):
    """Imprime el costo de una llamada y una proyección a 100 / 1.000 / 10.000 llamadas."""
    if not uso:
        info("La respuesta no trajo 'usageMetadata'; no puedo calcular el costo.")
        return
    costo, desglose = calcular_costo(modelo, uso)
    cop = costo * COP_POR_USD
    info(f"Tokens: {desglose}")
    info(f"Costo de ESTA llamada: ${costo:.6f} USD  (~${cop:,.2f} COP)")
    print(f"  {color('·', GRIS)} Proyección si todas las llamadas fueran como esta:")
    for n in (100, 1_000, 10_000):
        print(f"      {n:>6,} llamadas ≈ ${costo * n:,.4f} USD  (~${costo * n * COP_POR_USD:,.0f} COP)")

# Pixel PNG 1x1 transparente en base64 (sirve para tocar /api/analizar sin una foto real).
PNG_1PX = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)

VERDE = "\033[92m"
ROJO = "\033[91m"
AMARILLO = "\033[93m"
GRIS = "\033[90m"
FIN = "\033[0m"


def color(texto, c):
    # En Windows viejos los códigos ANSI pueden no verse; no pasa nada, es solo color.
    return f"{c}{texto}{FIN}"


def ok(msg):
    print(f"  {color('✔', VERDE)} {msg}")


def fallo(msg):
    print(f"  {color('✖', ROJO)} {msg}")


def info(msg):
    print(f"  {color('•', GRIS)} {msg}")


def pedir(url, metodo="GET", cuerpo=None, timeout=10, headers_extra=None):
    """Hace una petición y devuelve (status, datos_json_o_texto, error)."""
    datos = None
    headers = {"Accept": "application/json"}
    if cuerpo is not None:
        datos = json.dumps(cuerpo).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if headers_extra:
        headers.update(headers_extra)
    req = urllib.request.Request(url, data=datos, headers=headers, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            crudo = r.read().decode("utf-8", "replace")
            try:
                return r.status, json.loads(crudo), None
            except json.JSONDecodeError:
                return r.status, crudo, None
    except urllib.error.HTTPError as e:
        crudo = e.read().decode("utf-8", "replace")
        try:
            return e.code, json.loads(crudo), None
        except json.JSONDecodeError:
            return e.code, crudo, None
    except urllib.error.URLError as e:
        return None, None, str(e.reason)
    except socket.timeout:
        return None, None, "tiempo de espera agotado"
    except Exception as e:  # noqa: BLE001
        return None, None, str(e)


def probar_estado(base):
    print("\n1) Estado del servidor  (GET /api/estado)")
    status, datos, err = pedir(f"{base}/api/estado")
    if err:
        fallo(f"No pude conectarme: {err}")
        fallo("El servidor no responde en esa dirección.")
        print("\n  Posibles causas:")
        info("Ogeo no está corriendo. Arráncalo con: python run.py")
        info("La URL o el puerto no coinciden con los que imprime Ogeo al arrancar.")
        info("Si probaste con el celular: usa la IP de red (no 'localhost') y conéctate al mismo WiFi.")
        info("El firewall de Windows puede estar bloqueando el puerto. Permite el acceso a Node.js.")
        return False, None
    if status != 200:
        fallo(f"Respondió con código {status}: {datos}")
        return False, None
    ok(f"Servidor vivo · {datos.get('app')} v{datos.get('version')}")
    ia = datos.get("ia", {})
    if ia.get("proveedor") == "mock":
        info("IA en modo DEMO (sin clave). Las sugerencias son simuladas.")
        info("Para usar Gemini real, pon GEMINI_API_KEY en el archivo .env y reinicia.")
    elif ia.get("listo"):
        ok(f"IA conectada · {ia.get('proveedor')} · {ia.get('modelo')}")
    else:
        fallo(f"IA mal configurada · falta: {', '.join(ia.get('faltantes', []))}")
    return True, datos


def probar_retos(base):
    print("\n2) Lista de retos  (GET /api/retos)")
    status, datos, err = pedir(f"{base}/api/retos")
    if err or status != 200:
        fallo(f"No se pudo obtener los retos ({err or status}).")
        return None
    if isinstance(datos, list) and datos:
        ok(f"{len(datos)} retos disponibles. Primero: {datos[0].get('titulo', datos[0].get('id'))}")
        return datos[0].get("id")
    fallo("La lista de retos llegó vacía o con formato inesperado.")
    return None


def probar_metricas(base):
    print("\n3) Métricas  (GET /api/metricas)")
    status, datos, err = pedir(f"{base}/api/metricas")
    if err or status != 200:
        fallo(f"No se pudieron leer las métricas ({err or status}).")
        return
    ok("Métricas OK.")
    info(json.dumps(datos, ensure_ascii=False)[:200])


def probar_observaciones(base):
    print("\n4) Observaciones validadas  (GET /api/observaciones)")
    status, datos, err = pedir(f"{base}/api/observaciones")
    if err or status != 200:
        fallo(f"No se pudieron leer las observaciones ({err or status}).")
        return
    n = len(datos) if isinstance(datos, list) else 0
    ok(f"{n} observaciones validadas guardadas.")


def probar_analizar(base, reto_id):
    print("\n5) Analizar una foto de prueba  (POST /api/analizar)")
    if not reto_id:
        fallo("No tengo un reto válido para probar; me salto este paso.")
        return
    cuerpo = {
        "reto_id": reto_id,
        "imagen": f"data:image/png;base64,{PNG_1PX}",
        "lat": 4.60971,
        "lon": -74.08175,
        "nota": "prueba automática desde probar_api.py",
    }
    info("Enviando una imagen mínima de prueba (esto puede tardar si la IA es real)…")
    status, datos, err = pedir(f"{base}/api/analizar", metodo="POST", cuerpo=cuerpo, timeout=60)
    if err:
        fallo(f"La petición falló: {err}")
        return
    if status == 200 and isinstance(datos, dict) and datos.get("id"):
        ok(f"La API aceptó la foto y creó la observación {datos['id']}.")
        ia = datos.get("ia", {})
        info(f"Proveedor de IA: {ia.get('proveedor')} · {ia.get('ms')} ms")
        sug = ia.get("sugerencia", {})
        info(f"Elemento sugerido: {sug.get('elemento')} · etiquetas: {len(sug.get('etiquetas', []))}")
        # Limpiamos la observación de prueba para no ensuciar los datos.
        # Borrar exige ADMIN_TOKEN; sin él el servidor responde 401/403.
        token = os.environ.get("ADMIN_TOKEN") or leer_env().get("ADMIN_TOKEN", "")
        extra = {"X-Admin-Token": token} if token else None
        s2, _, e2 = pedir(f"{base}/api/observaciones/{datos['id']}", metodo="DELETE", headers_extra=extra)
        if s2 == 200:
            info("Observación de prueba eliminada.")
        elif s2 in (401, 403):
            info("No se borró la observación de prueba: hace falta ADMIN_TOKEN.")
        else:
            info(f"No se pudo borrar la observación de prueba (código {s2 or e2}). Puedes borrarla desde la app.")
    else:
        fallo(f"Respuesta inesperada (código {status}): {json.dumps(datos, ensure_ascii=False)[:300]}")


def leer_env():
    """Lee el archivo .env del proyecto y devuelve un diccionario. No depende de Node."""
    valores = {}
    archivo = RAIZ / ".env"
    if not archivo.exists():
        return valores
    for linea in archivo.read_text(encoding="utf-8").splitlines():
        limpia = linea.strip()
        if not limpia or limpia.startswith("#") or "=" not in limpia:
            continue
        clave, valor = limpia.split("=", 1)
        valor = valor.strip()
        if (valor.startswith('"') and valor.endswith('"')) or (valor.startswith("'") and valor.endswith("'")):
            valor = valor[1:-1]
        valores[clave.strip()] = valor
    return valores


def probar_gemini_directo():
    """Habla DIRECTO con Gemini (sin pasar por el servidor Node) para aislar el problema.

    Lee la clave y el modelo del .env, le hace una pregunta sencilla de texto
    y muestra la respuesta o el error EXACTO que devuelve Google.
    """
    print("\n*) Prueba DIRECTA a Gemini  (Python → Google, sin pasar por Node)")
    env = leer_env()
    clave = os.environ.get("GEMINI_API_KEY") or env.get("GEMINI_API_KEY", "")
    modelo = os.environ.get("GEMINI_MODEL") or env.get("GEMINI_MODEL", "gemini-3.8-flash")

    if not clave:
        fallo("No hay GEMINI_API_KEY en el .env. Ponla y guarda el archivo.")
        return
    info(f"Modelo: {modelo}")
    info(f"Clave: {clave[:6]}…{clave[-4:]} (longitud {len(clave)})")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    cuerpo = {
        "contents": [
            {"role": "user", "parts": [{"text": "Responde solo con la palabra: OK"}]}
        ]
    }
    datos = json.dumps(cuerpo).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=datos,
        headers={"Content-Type": "application/json", "x-goog-api-key": clave},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            resp = json.loads(r.read().decode("utf-8", "replace"))
        texto = (
            resp.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text", "")
        ).strip()
        ok(f"Gemini respondió: \"{texto}\"")
        ok("La clave y el modelo funcionan.")
        # Costo real de esta llamada, leído del usageMetadata que devuelve Gemini.
        mostrar_costo(modelo, resp.get("usageMetadata", {}))
    except urllib.error.HTTPError as e:
        crudo = e.read().decode("utf-8", "replace")
        fallo(f"Google rechazó la petición (HTTP {e.code}).")
        try:
            msg = json.loads(crudo).get("error", {}).get("message", crudo)
        except json.JSONDecodeError:
            msg = crudo
        info(f"Mensaje de Google: {msg[:400]}")
        if e.code in (400, 404):
            info("Suele ser el nombre del modelo incorrecto o no disponible para tu cuenta.")
        if e.code in (401, 403):
            info("Suele ser una clave inválida o sin permisos. Genera otra en https://aistudio.google.com/app/apikey")
    except urllib.error.URLError as e:
        fallo(f"No se pudo conectar con Google: {e.reason}")
        info("Esto es lo mismo que el 'fetch failed' del servidor: tu red/Windows no deja salir la petición.")
        info("Posibles causas: sin internet, un firewall/proxy corporativo, o un antivirus bloqueando la salida.")
    except socket.timeout:
        fallo("Google tardó demasiado en responder (timeout). Revisa tu conexión.")


def llamar_modelo(clave, modelo, con_imagen=True):
    """Llama a un modelo con un prompt tipo Ogeo. Devuelve (ok, info).

    info es el usageMetadata si salió bien, o un mensaje de error si falló.
    """
    prompt = (
        "Eres el asistente de Ogeo. Mira la foto de un comercio de barrio y sugiere "
        "etiquetas de OpenStreetMap en formato JSON: tipo de comercio, nombre si es legible, "
        "y una confianza de 0 a 1 para cada etiqueta. Responde breve y en español."
    )
    partes = []
    if con_imagen:
        partes.append({"inlineData": {"mimeType": "image/png", "data": PNG_1PX}})
    partes.append({"text": prompt})
    cuerpo = {"contents": [{"role": "user", "parts": partes}]}
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    req = urllib.request.Request(
        url,
        data=json.dumps(cuerpo).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": clave},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            resp = json.loads(r.read().decode("utf-8", "replace"))
        return True, resp.get("usageMetadata", {})
    except urllib.error.HTTPError as e:
        crudo = e.read().decode("utf-8", "replace")
        try:
            msg = json.loads(crudo).get("error", {}).get("message", crudo)
        except json.JSONDecodeError:
            msg = crudo
        return False, f"HTTP {e.code}: {msg[:120]}"
    except (urllib.error.URLError, socket.timeout) as e:
        return False, f"sin respuesta: {e}"


def comparar_modelos():
    """Prueba varios modelos con la misma imagen+prompt y arma una tabla de costos.

    Así ves cuáles te deja usar tu clave y cuánto cuesta cada uno, de más
    barato a más caro, para elegir el más conveniente para Ogeo.
    """
    print("\n#) Comparar modelos  (cuáles funcionan y cuánto cuestan)")
    env = leer_env()
    clave = os.environ.get("GEMINI_API_KEY") or env.get("GEMINI_API_KEY", "")
    if not clave:
        fallo("No hay GEMINI_API_KEY en el .env.")
        return
    info("Probando cada modelo con una imagen tipo Ogeo. Puede tardar un poco…\n")

    filas = []
    for modelo in MODELOS_CANDIDATOS:
        exito, dato = llamar_modelo(clave, modelo, con_imagen=True)
        if exito:
            costo, _ = calcular_costo(modelo, dato)
            filas.append((modelo, costo, dato))
            cop = costo * COP_POR_USD
            ok(f"{modelo:<26} ${costo:.6f} USD/llamada  (~${cop:.2f} COP)")
        else:
            fallo(f"{modelo:<26} no disponible · {dato}")

    if not filas:
        print()
        fallo("Ningún modelo de la lista funcionó con tu clave.")
        return

    filas.sort(key=lambda f: f[1])
    mas_barato = filas[0]
    print("\n  Resumen (de más barato a más caro, por llamada con imagen):")
    print("  " + "-" * 56)
    print(f"  {'modelo':<26}{'USD/llamada':>14}{'por 1.000':>14}")
    print("  " + "-" * 56)
    for modelo, costo, _ in filas:
        print(f"  {modelo:<26}{costo:>14.6f}{costo * 1000:>14.4f}")
    print("  " + "-" * 56)

    actual = os.environ.get("GEMINI_MODEL") or env.get("GEMINI_MODEL", "gemini-3.8-flash")
    print()
    info(f"Modelo actual en tu .env: {actual}")
    ok(f"Más barato disponible: {mas_barato[0]}  (${mas_barato[1]:.6f} USD/llamada)")
    # Comparación con el modelo actual, si funcionó.
    actual_fila = next((f for f in filas if actual.startswith(f[0]) or f[0].startswith(actual)), None)
    if actual_fila and actual_fila[0] != mas_barato[0] and actual_fila[1] > 0:
        ahorro = (1 - mas_barato[1] / actual_fila[1]) * 100
        info(f"Cambiar a {mas_barato[0]} te ahorraría ~{ahorro:.0f}% por llamada.")
        info(f"Para usarlo, en .env pon:  GEMINI_MODEL={mas_barato[0]}  y reinicia el servidor.")


def probar_costo_con_imagen():
    """Envía una imagen + prompt tipo Ogeo DIRECTO a Gemini y muestra el costo real.

    Se parece mucho más a lo que gasta la app de verdad que una pregunta de texto,
    porque las fotos consumen bastantes tokens de entrada.
    """
    print("\n$) Estimar costo con una imagen tipo Ogeo  (Python → Google)")
    env = leer_env()
    clave = os.environ.get("GEMINI_API_KEY") or env.get("GEMINI_API_KEY", "")
    modelo = os.environ.get("GEMINI_MODEL") or env.get("GEMINI_MODEL", "gemini-3.8-flash")
    if not clave:
        fallo("No hay GEMINI_API_KEY en el .env.")
        return
    info(f"Modelo: {modelo}")
    info("Nota: uso una imagen mínima (1x1). Una foto real gastará algo más de tokens de entrada,")
    info("pero el prompt y la salida pesan parecido, así que el estimado sirve de referencia.")

    prompt = (
        "Eres el asistente de Ogeo. Mira la foto de un comercio de barrio y sugiere "
        "etiquetas de OpenStreetMap en formato JSON: tipo de comercio, nombre si es legible, "
        "y una confianza de 0 a 1 para cada etiqueta. Responde breve y en español."
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{modelo}:generateContent"
    cuerpo = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"inlineData": {"mimeType": "image/png", "data": PNG_1PX}},
                    {"text": prompt},
                ],
            }
        ]
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(cuerpo).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": clave},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            resp = json.loads(r.read().decode("utf-8", "replace"))
        ok("Gemini procesó la imagen + prompt.")
        mostrar_costo(modelo, resp.get("usageMetadata", {}))
    except urllib.error.HTTPError as e:
        crudo = e.read().decode("utf-8", "replace")
        fallo(f"Google rechazó la petición (HTTP {e.code}).")
        try:
            info("Mensaje: " + json.loads(crudo).get("error", {}).get("message", crudo)[:300])
        except json.JSONDecodeError:
            info(crudo[:300])
    except (urllib.error.URLError, socket.timeout) as e:
        fallo(f"No se pudo completar la petición: {e}")


def main():
    p = argparse.ArgumentParser(description="Diagnóstico de la API de Ogeo.")
    p.add_argument("--url", help="URL base, p. ej. http://192.168.1.50:8787")
    p.add_argument("--puerto", type=int, default=8787, help="Puerto en localhost (si no usas --url).")
    p.add_argument("--analizar", action="store_true", help="También enviar una foto de prueba a /api/analizar.")
    p.add_argument("--gemini", action="store_true", help="Probar DIRECTO con Gemini (sin pasar por el servidor Node).")
    p.add_argument("--costo", action="store_true", help="Estimar el costo de una llamada con imagen tipo Ogeo.")
    p.add_argument("--modelos", action="store_true", help="Comparar qué modelos funcionan con tu clave y su costo.")
    args = p.parse_args()

    # Pruebas directas a Gemini: no necesitan que el servidor esté corriendo.
    if args.gemini or args.costo or args.modelos:
        print(f"\n  Ogeo · diagnóstico de API")
        if args.gemini:
            probar_gemini_directo()
        if args.costo:
            probar_costo_con_imagen()
        if args.modelos:
            comparar_modelos()
        print()
        return

    base = (args.url or f"http://localhost:{args.puerto}").rstrip("/")

    print(f"\n  Ogeo · diagnóstico de API")
    print(f"  Probando: {base}\n" + "  " + "-" * 40)

    vivo, _ = probar_estado(base)
    if not vivo:
        print("\n  Resumen: el servidor NO respondió. Revisa las causas de arriba.\n")
        sys.exit(1)

    reto_id = probar_retos(base)
    probar_metricas(base)
    probar_observaciones(base)
    if args.analizar:
        probar_analizar(base, reto_id)
    else:
        print("\n  (Añade --analizar para probar el envío de una foto a la IA.)")

    print("\n  Resumen: el servidor responde y las rutas básicas funcionan. ✔\n")


if __name__ == "__main__":
    main()
