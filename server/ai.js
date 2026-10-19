// Módulo de IA de Ogeo.
// Un solo punto de entrada (analizarImagen) con tres proveedores intercambiables por variables de entorno:
//   - mock     → modo demo, sin claves, sugerencias simuladas
//   - aistudio → Gemini con clave de Google AI Studio (GEMINI_API_KEY)
//   - vertex   → Gemini en Vertex AI con cuenta de servicio (créditos de Google Cloud)
// Se usa la API REST directamente, así que no hace falta instalar el SDK.

import fs from 'node:fs';
import crypto from 'node:crypto';
import { sugerenciaDemo } from './mock.js';

const MODELO = () => process.env.GEMINI_MODEL || 'gemini-2.5-flash';

export function proveedorActivo() {
  const forzado = (process.env.AI_PROVIDER || 'auto').toLowerCase();
  if (forzado !== 'auto') return forzado;
  if (String(process.env.GOOGLE_GENAI_USE_VERTEXAI).toLowerCase() === 'true') return 'vertex';
  if (process.env.GEMINI_API_KEY) return 'aistudio';
  return 'mock';
}

export function estadoIA() {
  const proveedor = proveedorActivo();
  const faltantes = [];
  if (proveedor === 'aistudio' && !process.env.GEMINI_API_KEY) faltantes.push('GEMINI_API_KEY');
  if (proveedor === 'vertex') {
    if (!process.env.GOOGLE_CLOUD_PROJECT) faltantes.push('GOOGLE_CLOUD_PROJECT');
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      faltantes.push('GOOGLE_APPLICATION_CREDENTIALS(_JSON)');
    }
  }
  return {
    proveedor,
    modelo: proveedor === 'mock' ? 'demo' : MODELO(),
    listo: faltantes.length === 0,
    faltantes
  };
}

// ---------- Prompt y esquema de respuesta ----------

const INSTRUCCION_SISTEMA = `Eres el asistente de etiquetado de Ogeo, una herramienta que ayuda a personas sin experiencia a contribuir a OpenStreetMap (OSM) a partir de fotos tomadas en la calle, en ciudades de Latinoamérica.

Reglas:
- Sugiere SOLO etiquetas OSM verificables en la foto o en la nota de la persona. Nunca inventes nombres, horarios ni teléfonos.
- name=* únicamente si el letrero es claramente legible; copia el texto tal como aparece (respeta tildes, corrige mayúsculas sostenidas a formato título).
- Usa las convenciones oficiales de la wiki de OSM (claves en inglés, valores en minúscula con guion bajo).
- Asigna a cada etiqueta una confianza entre 0 y 1 y una evidencia breve en español (qué viste que la respalda).
- Si la foto no muestra un elemento mapeable para el reto, marca es_mapeable=false y explica en advertencias.
- Si aparecen rostros, placas de vehículos u otros datos personales, agrégalo en advertencias.
- Responde en español, de forma breve.`;

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    es_mapeable: { type: 'BOOLEAN' },
    elemento: { type: 'STRING', description: 'Descripción corta del elemento, máximo 8 palabras' },
    texto_detectado: { type: 'STRING', description: 'Texto legible en la foto, vacío si no hay' },
    categoria: { type: 'STRING' },
    subcategoria: { type: 'STRING' },
    etiquetas: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          clave: { type: 'STRING' },
          valor: { type: 'STRING' },
          confianza: { type: 'NUMBER' },
          evidencia: { type: 'STRING' }
        },
        required: ['clave', 'valor', 'confianza', 'evidencia']
      }
    },
    confianza_global: { type: 'NUMBER' },
    advertencias: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['es_mapeable', 'elemento', 'texto_detectado', 'categoria', 'subcategoria', 'etiquetas', 'confianza_global', 'advertencias']
};

function construirPrompt({ reto, nota, lat, lon }) {
  return [
    `Reto: ${reto.titulo}.`,
    `Contexto del reto: ${reto.contexto_ia}`,
    `Etiquetas de referencia: ${reto.etiquetas_guia.join(', ')}.`,
    lat != null && lon != null ? `Ubicación aproximada: ${lat.toFixed(5)}, ${lon.toFixed(5)}.` : 'Ubicación: desconocida.',
    nota ? `Nota de la persona: "${nota}"` : 'La persona no dejó nota.',
    'Analiza la foto y devuelve la sugerencia en el formato JSON indicado.'
  ].join('\n');
}

function cuerpoSolicitud({ imagenBase64, mime, prompt }) {
  return {
    systemInstruction: { parts: [{ text: INSTRUCCION_SISTEMA }] },
    contents: [
      {
        role: 'user',
        parts: [{ inlineData: { mimeType: mime, data: imagenBase64 } }, { text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: ESQUEMA
    }
  };
}

function extraerJSON(respuesta) {
  const texto = respuesta?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!texto) {
    const motivo = respuesta?.promptFeedback?.blockReason || respuesta?.candidates?.[0]?.finishReason || 'sin contenido';
    throw new Error(`La IA no devolvió una respuesta (${motivo}).`);
  }
  try {
    return JSON.parse(texto);
  } catch {
    const m = texto.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error('La IA devolvió un formato inesperado.');
  }
}

async function llamar(url, headers, cuerpo) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(cuerpo),
      signal: ctrl.signal
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = datos?.error?.message || `HTTP ${r.status}`;
      const err = new Error(r.status === 429 ? `Límite de uso de la IA alcanzado, intenta en un minuto. (${msg})` : msg);
      err.status = r.status;
      throw err;
    }
    return datos;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('La IA tardó demasiado en responder.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

// ---------- Google AI Studio ----------

async function analizarAIStudio(cuerpo) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO()}:generateContent`;
  return llamar(url, { 'x-goog-api-key': process.env.GEMINI_API_KEY }, cuerpo);
}

// ---------- Vertex AI (cuenta de servicio, firmado JWT sin dependencias) ----------

let tokenCache = { token: null, expira: 0 };

function credencialesVertex() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    return JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
  }
  return JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
}

function b64url(entrada) {
  return Buffer.from(entrada).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function tokenVertex() {
  const ahora = Math.floor(Date.now() / 1000);
  if (tokenCache.token && tokenCache.expira - 60 > ahora) return tokenCache.token;
  const cred = credencialesVertex();
  const tokenUri = cred.token_uri || 'https://oauth2.googleapis.com/token';
  const cabecera = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const carga = b64url(
    JSON.stringify({
      iss: cred.client_email,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      aud: tokenUri,
      iat: ahora,
      exp: ahora + 3600
    })
  );
  const firma = crypto.createSign('RSA-SHA256').update(`${cabecera}.${carga}`).sign(cred.private_key);
  const jwt = `${cabecera}.${carga}.${b64url(firma)}`;
  const r = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt })
  });
  const datos = await r.json();
  if (!r.ok) throw new Error(`No se pudo autenticar con Google Cloud: ${datos.error_description || datos.error}`);
  tokenCache = { token: datos.access_token, expira: ahora + (datos.expires_in || 3600) };
  return tokenCache.token;
}

async function analizarVertex(cuerpo) {
  const proyecto = process.env.GOOGLE_CLOUD_PROJECT;
  const region = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
  const host = region === 'global' ? 'aiplatform.googleapis.com' : `${region}-aiplatform.googleapis.com`;
  const url = `https://${host}/v1/projects/${proyecto}/locations/${region}/publishers/google/models/${MODELO()}:generateContent`;
  const token = await tokenVertex();
  return llamar(url, { Authorization: `Bearer ${token}` }, cuerpo);
}

// ---------- Normalización ----------

const recortar = (n) => Math.max(0, Math.min(1, Number.isFinite(+n) ? +n : 0));

export function normalizarSugerencia(s) {
  const vistas = new Set();
  const etiquetas = [];
  for (const e of Array.isArray(s?.etiquetas) ? s.etiquetas : []) {
    const clave = String(e?.clave || '').trim().replace(/\s+/g, '_');
    const valor = String(e?.valor ?? '').trim();
    if (!clave || !valor || vistas.has(clave)) continue;
    vistas.add(clave);
    etiquetas.push({ clave, valor, confianza: recortar(e.confianza), evidencia: String(e?.evidencia || '').trim() });
  }
  return {
    es_mapeable: s?.es_mapeable !== false,
    elemento: String(s?.elemento || 'Elemento sin describir').trim(),
    texto_detectado: String(s?.texto_detectado || '').trim(),
    categoria: String(s?.categoria || '').trim(),
    subcategoria: String(s?.subcategoria || '').trim(),
    etiquetas,
    confianza_global: recortar(s?.confianza_global),
    advertencias: (Array.isArray(s?.advertencias) ? s.advertencias : []).map(String).filter(Boolean)
  };
}

// ---------- Punto de entrada ----------

export async function analizarImagen({ imagenBase64, mime = 'image/jpeg', reto, nota, lat, lon }) {
  const inicio = Date.now();
  const estado = estadoIA();
  if (!estado.listo) throw new Error(`Configuración de IA incompleta. Falta: ${estado.faltantes.join(', ')}`);

  let sugerencia;
  if (estado.proveedor === 'mock') {
    sugerencia = await sugerenciaDemo({ reto, nota });
  } else {
    const cuerpo = cuerpoSolicitud({ imagenBase64, mime, prompt: construirPrompt({ reto, nota, lat, lon }) });
    const respuesta = estado.proveedor === 'vertex' ? await analizarVertex(cuerpo) : await analizarAIStudio(cuerpo);
    sugerencia = extraerJSON(respuesta);
  }

  return {
    proveedor: estado.proveedor,
    modelo: estado.modelo,
    ms: Date.now() - inicio,
    sugerencia: normalizarSugerencia(sugerencia)
  };
}
