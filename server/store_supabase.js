// Almacenamiento en Supabase (tabla "observaciones" + bucket privado "fotos").
// Sin SDK: usa fetch nativo contra la API REST (PostgREST) y la API de Storage.
// Se activa cuando hay SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el entorno.
//
// Claves: las nuevas (sb_secret_...) NO son JWT, van en el header `apikey`.
// Enviamos además Authorization: Bearer <clave> porque Storage lo espera para
// operar con privilegios de servicio. Esto funciona con claves nuevas y legacy.

import crypto from 'node:crypto';

let URL_BASE;
let CLAVE;
let BUCKET;
let URL_FIRMADA_SEG;

export async function iniciarStore(_raiz) {
  URL_BASE = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  CLAVE = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  BUCKET = process.env.SUPABASE_BUCKET || 'fotos';
  URL_FIRMADA_SEG = Number(process.env.SUPABASE_URL_FIRMADA_SEG) || 3600;
  if (!URL_BASE || !CLAVE) throw new Error('Supabase: faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
}

export function infoStore() {
  const host = (() => {
    try {
      return new URL(URL_BASE).host;
    } catch {
      return URL_BASE;
    }
  })();
  return { backend: 'supabase', detalle: host };
}

function cabeceras(extra = {}) {
  return {
    apikey: CLAVE,
    Authorization: `Bearer ${CLAVE}`,
    ...extra
  };
}

async function fallo(r, contexto) {
  let detalle = '';
  try {
    detalle = await r.text();
  } catch {
    /* sin cuerpo */
  }
  throw new Error(`Supabase ${contexto} (HTTP ${r.status}): ${detalle.slice(0, 300)}`);
}

export function nuevoId() {
  return crypto.randomBytes(6).toString('hex');
}

// ---------- Tabla observaciones (PostgREST) ----------

const REST = () => `${URL_BASE}/rest/v1/observaciones`;

export async function crear(obs) {
  const r = await fetch(REST(), {
    method: 'POST',
    headers: cabeceras({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify(obs)
  });
  if (!r.ok) await fallo(r, 'crear observación');
  const filas = await r.json();
  return filas[0];
}

export async function actualizar(id, cambios) {
  const url = `${REST()}?id=eq.${encodeURIComponent(id)}`;
  const r = await fetch(url, {
    method: 'PATCH',
    headers: cabeceras({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify(cambios)
  });
  if (!r.ok) await fallo(r, 'actualizar observación');
  const filas = await r.json();
  return filas[0] || null;
}

// PATCH condicional: solo escribe si la fila sigue en estado pendiente.
export async function actualizarSiPendiente(id, cambios) {
  const url = `${REST()}?id=eq.${encodeURIComponent(id)}&estado=eq.pendiente`;
  const r = await fetch(url, {
    method: 'PATCH',
    headers: cabeceras({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify(cambios)
  });
  if (!r.ok) await fallo(r, 'actualizar observación pendiente');
  const filas = await r.json();
  return filas[0] || null;
}

export async function obtener(id) {
  const url = `${REST()}?id=eq.${encodeURIComponent(id)}&limit=1`;
  const r = await fetch(url, { headers: cabeceras() });
  if (!r.ok) await fallo(r, 'obtener observación');
  const filas = await r.json();
  return filas[0];
}

export async function listar() {
  // order explícito para no depender del orden físico; index.js ya reordena.
  const url = `${REST()}?select=*&order=creada_en.desc`;
  const r = await fetch(url, { headers: cabeceras() });
  if (!r.ok) await fallo(r, 'listar observaciones');
  return r.json();
}

export async function eliminar(id) {
  const obs = await obtener(id);
  if (!obs) return false;
  const url = `${REST()}?id=eq.${encodeURIComponent(id)}`;
  const r = await fetch(url, { method: 'DELETE', headers: cabeceras({ Prefer: 'return=minimal' }) });
  if (!r.ok) await fallo(r, 'eliminar observación');
  if (obs.foto) await borrarFoto(obs.foto);
  return true;
}

// ---------- Storage (bucket privado "fotos") ----------

// Sube la foto tal cual llega (el frontend ya la redimensiona). Devuelve la
// ruta dentro del bucket, que se guarda en la columna "foto": <reto_id>/<id>.jpg
export async function guardarFoto(id, buffer, reto_id = 'sin-reto', mime = 'image/jpeg') {
  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const ruta = `${reto_id}/${id}.${ext}`;
  const url = `${URL_BASE}/storage/v1/object/${BUCKET}/${ruta}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: cabeceras({ 'Content-Type': mime, 'x-upsert': 'true' }),
    body: buffer
  });
  if (!r.ok) await fallo(r, 'subir foto');
  return ruta;
}

async function borrarFoto(ruta) {
  const url = `${URL_BASE}/storage/v1/object/${BUCKET}/${ruta}`;
  const r = await fetch(url, { method: 'DELETE', headers: cabeceras() });
  // No es crítico si la foto ya no existe.
  return r.ok;
}

// index.js usa esto para servir /fotos/: devuelve una URL firmada temporal.
export async function urlFirmadaFoto(ruta) {
  const url = `${URL_BASE}/storage/v1/object/sign/${BUCKET}/${ruta}`;
  const r = await fetch(url, {
    method: 'POST',
    headers: cabeceras({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ expiresIn: URL_FIRMADA_SEG })
  });
  if (!r.ok) await fallo(r, 'firmar URL de foto');
  const datos = await r.json();
  // La API de Storage devuelve la propiedad como signedURL (o signedUrl según versión).
  let firmada = datos.signedURL || datos.signedUrl || '';
  if (firmada.startsWith('http')) return firmada;
  // Viene relativa como "/object/sign/..."; hay que anteponer "/storage/v1".
  if (!firmada.startsWith('/')) firmada = `/${firmada}`;
  if (!firmada.startsWith('/storage/v1')) firmada = `/storage/v1${firmada}`;
  return `${URL_BASE}${firmada}`;
}

// En Supabase no servimos el binario directo; index.js redirige a la URL firmada.
export async function leerFoto(_ruta) {
  return null;
}
