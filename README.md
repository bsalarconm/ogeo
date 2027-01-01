# Ogeo · Mapea lo que ves

IA asistida para convertir observaciones cotidianas en contribuciones verificables a OpenStreetMap.
Prototipo para **State of the Map Latam 2026**.

> **IA asistida, no edición automática.** La IA sugiere etiquetas OSM a partir de una foto; la persona confirma, corrige o descarta. Ogeo nunca edita OSM por su cuenta: exporta archivos para revisar y subir con JOSM.

---

## Arrancar en 10 segundos

Requisito único: **Node.js 18 o superior** → https://nodejs.org (versión LTS).

```bash
python run.py
```

O ábrelo en Kiro/VS Code y dale ▶ a `run.py`. Se abre `http://localhost:8787` en el navegador.
No hay `npm install`: el proyecto no tiene dependencias.

Sin claves configuradas, la IA corre en **modo demo** (sugerencias simuladas, marcadas como tal), así que todo el flujo funciona desde el primer momento.

Opciones: `--puerto 9000`, `--no-abrir`, `--sin-recarga`.
El servidor se reinicia solo cuando editas archivos de `server/`; para cambios en `public/`, basta con recargar el navegador.

## Conectar la IA (Gemini)

Edita el archivo `.env` (se crea solo la primera vez que corres `run.py`):

**Opción A · Google AI Studio (nivel gratuito)**
1. Crea una clave en https://aistudio.google.com/app/apikey
2. En `.env`: `GEMINI_API_KEY=tu_clave`

**Opción B · Vertex AI (créditos de Google Cloud)**
1. En Google Cloud: crea un proyecto, activa la *Vertex AI API* y crea una cuenta de servicio con el rol *Vertex AI User*; descarga su JSON.
2. En `.env`:
   ```
   GOOGLE_GENAI_USE_VERTEXAI=true
   GOOGLE_CLOUD_PROJECT=id-de-tu-proyecto
   GOOGLE_CLOUD_LOCATION=us-central1
   GOOGLE_APPLICATION_CREDENTIALS=C:\ruta\a\cuenta-servicio.json
   ```
   (En Render usa `GOOGLE_APPLICATION_CREDENTIALS_JSON` con el contenido del JSON en una línea.)

Para cambiar de proveedor solo cambias variables; el código es el mismo. El chip de la barra superior muestra cuál está activo («IA demo» o «Gemini»). El modelo se cambia con `GEMINI_MODEL`.

## Almacenamiento: local o Supabase

Ogeo elige el backend al arrancar, según el entorno:

- **Sin variables de Supabase** (por defecto): guarda las observaciones en `data/observaciones.json` y las fotos en `data/fotos/`. Ideal para desarrollo local.
- **Con Supabase**: si defines `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, guarda las observaciones en la tabla `observaciones` y las fotos en el bucket privado `fotos`. Las fotos se sirven por `/fotos/<ruta>` con un redirect a una URL firmada temporal.

No hace falta instalar nada: Ogeo habla con Supabase por su API REST (PostgREST) y de Storage usando `fetch` nativo, sin SDK.

**Configurar (en `.env` o en Render):**

```
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...   # o la service_role legacy
SUPABASE_BUCKET=fotos
SUPABASE_URL_FIRMADA_SEG=3600             # opcional
```

Los valores salen del panel de Supabase → **Project Settings → API**. La clave secreta va solo en el servidor; **nunca** en el frontend ni en Git. La base de datos (tabla `observaciones` con RLS y bucket privado `fotos`) se crea con el SQL del proyecto.

El frontend reduce la foto a **1600 px de lado mayor, JPEG ~0.8** antes de enviarla; esa misma imagen se usa para la IA y se sube a Storage tal cual (el backend no la reprocesa).

## Token de administración

El público puede ver los aportes y enviar contribuciones nuevas. Eliminar un aporte o reescribir uno ya validado exige el secreto `ADMIN_TOKEN`.

1. Genera un valor largo y aleatorio (por ejemplo `openssl rand -hex 32`).
2. En local, ponlo en `.env`: `ADMIN_TOKEN=...`
3. En Render: abre el servicio → **Environment** → **Add Environment Variable** → clave `ADMIN_TOKEN` y el valor secreto. El Blueprint (`render.yaml`) declara la variable con `sync: false`, así que Render no la lee del repositorio: hay que escribirla en el panel y redesplegar.
4. Si `ADMIN_TOKEN` no está definido, esas operaciones se rechazan (403). Un token ausente o incorrecto responde 401.

El cliente envía el token en `X-Admin-Token` o en `Authorization: Bearer <token>`. En la pantalla de aportes, **Eliminar** pide el token solo cuando hace falta y no lo guarda fuera de la sesión del navegador.

## Flujo de la app

1. **Retos**: comercios de barrio, señales de tránsito, accesibilidad, mobiliario urbano.
2. **Captura**: foto (se reduce a 1600 px antes de enviarse) + GPS + nota breve.
3. **Sugerencia de la IA**: texto detectado, categoría y etiquetas OSM con confianza y evidencia.
4. **Validación humana**: editar, quitar o añadir etiquetas y ajustar el punto en el mapa.
5. **Aportes**: puntos, niveles, métricas del piloto y exportación (.osm para JOSM, GeoJSON, CSV).

Cada aporte guarda lo que sugirió la IA **y** lo que validó la persona. De ahí salen las métricas para la ponencia: precisión de etiquetas, porcentaje de corrección humana y resultados por reto.

## Estructura

```
ogeo/
├── run.py               ← arranque con un clic
├── .env.example         ← configuración (copiar a .env)
├── LICENSE              ← MIT
├── CITATION.cff         ← cómo citar Ogeo
├── .zenodo.json         ← metadatos para Zenodo
├── DESIGN.md            ← sistema de diseño de referencia
├── server/
│   ├── index.js         ← servidor HTTP + API
│   ├── ai.js            ← IA: demo / AI Studio / Vertex (REST, sin SDK)
│   ├── mock.js          ← sugerencias simuladas del modo demo
│   ├── retos.js         ← catálogo de retos (agrega retos aquí)
│   ├── store.js         ← selector de almacenamiento (elige JSON o Supabase)
│   ├── store_json.js    ← backend de archivos locales (data/)
│   ├── store_supabase.js← backend de Supabase (REST + Storage, sin SDK)
│   ├── metricas.js      ← comparación IA vs. persona, puntos y niveles
│   └── exportar.js      ← .osm, GeoJSON y CSV
├── public/              ← web móvil (HTML + CSS + JS modular, sin compilación)
│   ├── index.html
│   ├── css/styles.css
│   └── js/ app.js, util.js, arte.js (ilustraciones SVG), views/*
└── data/                ← observaciones.json y fotos/ (se crea solo; no subir a git)
```

## API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/estado` | Versión, proveedor de IA y backend de datos activo |
| GET | `/api/retos` | Catálogo de retos |
| POST | `/api/analizar` | `{reto_id, imagen (dataURL), lat, lon, nota}` → sugerencia de la IA |
| POST | `/api/observaciones/:id/validar` | `{decision: confirmar\|descartar, etiquetas, lat, lon, nota}` |
| GET | `/api/observaciones` | Aportes validados (vista pública) |
| GET | `/api/observaciones/:id` | Un aporte (hace falta para validar) |
| DELETE | `/api/observaciones/:id` | Eliminar un aporte. Requiere `ADMIN_TOKEN` |
| GET | `/api/metricas` | Métricas del piloto |
| GET | `/api/exportar/osm` · `geojson` · `csv` | Descargas |

La primera validación (`POST /api/observaciones/:id/validar`) sigue siendo pública: forma parte del envío. Volver a validar un aporte ya cerrado requiere `ADMIN_TOKEN`.

## Probar en el celular

Con el computador y el celular en la misma red Wi-Fi, abre en el celular la dirección «En tu red» que muestra la consola.
Por seguridad, los navegadores **solo dan GPS en HTTPS**: por la red local la cámara funciona, pero la ubicación se marca a mano en el mapa.
Para el piloto en la calle, despliega en Render (HTTPS automático) y tendrás GPS real.

## Próximos pasos

- ~~Supabase: base de datos y almacenamiento de fotos.~~ ✓ Hecho (ver «Almacenamiento»).
- Despliegue en Render.
- Publicación opcional como Notas OSM.
