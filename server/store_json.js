// Almacenamiento local en archivos (data/observaciones.json + data/fotos/).
// Backend por defecto cuando NO hay variables de Supabase en el entorno.
//
// Toda la interfaz es async para ser intercambiable con el store de Supabase
// (ver store.js). El store JSON no necesita await internamente, pero devuelve
// promesas para que index.js funcione igual con cualquier backend.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

let DIR_DATOS;
let ARCHIVO;
let DIR_FOTOS;
let cola = Promise.resolve();

export async function iniciarStore(raiz) {
  DIR_DATOS = path.join(raiz, 'data');
  ARCHIVO = path.join(DIR_DATOS, 'observaciones.json');
  DIR_FOTOS = path.join(DIR_DATOS, 'fotos');
  fs.mkdirSync(DIR_FOTOS, { recursive: true });
  if (!fs.existsSync(ARCHIVO)) fs.writeFileSync(ARCHIVO, '[]');
}

// Describe el backend activo (para /api/estado y logs).
export function infoStore() {
  return { backend: 'json', detalle: 'archivos locales en data/' };
}

function leer() {
  try {
    return JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
  } catch {
    return [];
  }
}

function escribir(lista) {
  const tmp = `${ARCHIVO}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(lista, null, 2));
  fs.renameSync(tmp, ARCHIVO);
}

// Serializa las escrituras para que dos peticiones simultáneas no se pisen.
function enCola(fn) {
  const p = cola.then(fn);
  cola = p.catch(() => {});
  return p;
}

export function nuevoId() {
  return crypto.randomBytes(6).toString('hex');
}

// Guarda la foto en disco. Recibe el mismo (id, buffer, reto_id, mime) que el
// store de Supabase; en JSON ignoramos reto_id/mime y usamos siempre .jpg.
export async function guardarFoto(id, buffer, _reto_id, _mime) {
  const nombre = `${id}.jpg`;
  fs.writeFileSync(path.join(DIR_FOTOS, nombre), buffer);
  return nombre;
}

// Devuelve el buffer de una foto (o null). Lo usa index.js para servir /fotos/.
export async function leerFoto(nombre) {
  const destino = path.normalize(path.join(DIR_FOTOS, nombre));
  if (!destino.startsWith(DIR_FOTOS) || !fs.existsSync(destino)) return null;
  return { buffer: fs.readFileSync(destino), tipo: 'image/jpeg' };
}

// En JSON no hay URL firmada; index.js sirve el archivo directo con leerFoto.
export async function urlFirmadaFoto(_nombre) {
  return null;
}

export async function listar() {
  return leer();
}

export async function obtener(id) {
  return leer().find((o) => o.id === id);
}

export async function crear(obs) {
  return enCola(() => {
    const lista = leer();
    lista.push(obs);
    escribir(lista);
    return obs;
  });
}

export async function actualizar(id, cambios) {
  return enCola(() => {
    const lista = leer();
    const i = lista.findIndex((o) => o.id === id);
    if (i === -1) return null;
    lista[i] = { ...lista[i], ...cambios };
    escribir(lista);
    return lista[i];
  });
}

// Actualiza solo si sigue pendiente. Devuelve null si no existe o ya no está pendiente.
export async function actualizarSiPendiente(id, cambios) {
  return enCola(() => {
    const lista = leer();
    const i = lista.findIndex((o) => o.id === id);
    if (i === -1 || lista[i].estado !== 'pendiente') return null;
    lista[i] = { ...lista[i], ...cambios };
    escribir(lista);
    return lista[i];
  });
}

export async function eliminar(id) {
  return enCola(() => {
    const lista = leer();
    const obs = lista.find((o) => o.id === id);
    if (!obs) return false;
    escribir(lista.filter((o) => o.id !== id));
    if (obs.foto) fs.rmSync(path.join(DIR_FOTOS, obs.foto), { force: true });
    return true;
  });
}
