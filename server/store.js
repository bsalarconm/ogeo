// Selector de almacenamiento de Ogeo.
//
// Elige el backend una sola vez, al arrancar:
//   - Supabase  → si hay SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el entorno.
//   - JSON local → en cualquier otro caso (comportamiento por defecto de siempre).
//
// Ambos backends exponen la MISMA interfaz async, así que index.js no cambia
// según el backend. Si Supabase falla al iniciar, caemos a JSON y avisamos.

import * as json from './store_json.js';
import * as supabase from './store_supabase.js';

let activo = json;

function hayConfigSupabase() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function iniciarStore(raiz) {
  if (hayConfigSupabase()) {
    try {
      await supabase.iniciarStore(raiz);
      activo = supabase;
      return;
    } catch (e) {
      console.error(`  ⚠ No pude iniciar Supabase (${e.message}). Uso almacenamiento local JSON.`);
    }
  }
  activo = json;
  await json.iniciarStore(raiz);
}

export function infoStore() {
  return activo.infoStore();
}

// Reexportamos la interfaz delegando siempre en el backend activo.
export const nuevoId = () => activo.nuevoId();
export const guardarFoto = (id, buffer, reto_id, mime) => activo.guardarFoto(id, buffer, reto_id, mime);
export const leerFoto = (ruta) => activo.leerFoto(ruta);
export const urlFirmadaFoto = (ruta) => activo.urlFirmadaFoto(ruta);
export const listar = () => activo.listar();
export const obtener = (id) => activo.obtener(id);
export const crear = (obs) => activo.crear(obs);
export const actualizar = (id, cambios) => activo.actualizar(id, cambios);
export const actualizarSiPendiente = (id, cambios) => activo.actualizarSiPendiente(id, cambios);
export const eliminar = (id) => activo.eliminar(id);
