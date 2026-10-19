// Almacenamiento local en archivos (data/observaciones.json + data/fotos/).
// Está aislado en este módulo para cambiarlo por Supabase más adelante
// sin tocar el resto del servidor: basta con reimplementar estas funciones.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

let DIR_DATOS;
let ARCHIVO;
let DIR_FOTOS;
let cola = Promise.resolve();

export function iniciarStore(raiz) {
  DIR_DATOS = path.join(raiz, 'data');
  ARCHIVO = path.join(DIR_DATOS, 'observaciones.json');
  DIR_FOTOS = path.join(DIR_DATOS, 'fotos');
  fs.mkdirSync(DIR_FOTOS, { recursive: true });
  if (!fs.existsSync(ARCHIVO)) fs.writeFileSync(ARCHIVO, '[]');
}

export const dirFotos = () => DIR_FOTOS;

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

export function guardarFoto(id, buffer) {
  const nombre = `${id}.jpg`;
  fs.writeFileSync(path.join(DIR_FOTOS, nombre), buffer);
  return nombre;
}

export function listar() {
  return leer();
}

export function obtener(id) {
  return leer().find((o) => o.id === id);
}

export function crear(obs) {
  return enCola(() => {
    const lista = leer();
    lista.push(obs);
    escribir(lista);
    return obs;
  });
}

export function actualizar(id, cambios) {
  return enCola(() => {
    const lista = leer();
    const i = lista.findIndex((o) => o.id === id);
    if (i === -1) return null;
    lista[i] = { ...lista[i], ...cambios };
    escribir(lista);
    return lista[i];
  });
}

export function eliminar(id) {
  return enCola(() => {
    const lista = leer();
    const obs = lista.find((o) => o.id === id);
    if (!obs) return false;
    escribir(lista.filter((o) => o.id !== id));
    if (obs.foto) fs.rmSync(path.join(DIR_FOTOS, obs.foto), { force: true });
    return true;
  });
}
