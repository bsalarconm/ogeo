// Ogeo — punto de entrada de la web móvil.
// Enrutador por hash (#/...), estado compartido y estructura (barra superior + navegación inferior).

import { api, esc } from './util.js';
import { marca, ic } from './arte.js';
import { vistaInicio } from './views/inicio.js';
import { vistaElegir, vistaCaptura } from './views/captura.js';
import { vistaValidar, vistaListo } from './views/validar.js';
import { vistaAportes } from './views/aportes.js';

export const estado = {
  retos: [],
  ia: null,
  metricas: null,
  captura: null, // { retoId, foto, lat, lon, precision, nota }
  ultimoResultado: null
};

const RUTAS = [
  [/^\/$/, vistaInicio, 'inicio'],
  [/^\/capturar$/, vistaElegir, 'capturar'],
  [/^\/reto\/([\w-]+)$/, vistaCaptura, 'capturar'],
  [/^\/validar\/([a-f0-9]+)$/, vistaValidar, 'capturar'],
  [/^\/listo\/([a-f0-9]+)$/, vistaListo, 'capturar'],
  [/^\/aportes$/, vistaAportes, 'aportes']
];

const raiz = document.getElementById('app');
let limpiar = null;

export function ir(ruta) {
  location.hash = `#${ruta}`;
}

export async function refrescarMetricas() {
  estado.metricas = await api('/api/metricas');
  pintarCabecera();
  return estado.metricas;
}

function pintarCabecera() {
  const ia = estado.ia;
  const etiquetaIA = !ia ? '…' : ia.proveedor === 'mock' ? 'IA demo' : 'Gemini';
  const puntos = estado.metricas?.puntos ?? 0;
  document.getElementById('topbar').innerHTML = `
    <a class="brand" href="#/" aria-label="Ogeo, inicio">${marca}<span>Ogeo</span></a>
    <div class="topbar-right">
      <span class="chip-pill" title="${ia ? esc(`${ia.proveedor} · ${ia.modelo}`) : ''}"><span class="dot ${ia?.proveedor === 'mock' ? 'stone' : 'grass'}"></span>${etiquetaIA}</span>
      <a class="chip-pill" href="#/aportes" style="text-decoration:none"><b style="font-weight:500">${puntos}</b>&nbsp;pts</a>
    </div>`;
}

function pintarNavegacion(seccion) {
  document.getElementById('tabbar').innerHTML = `
    <a class="tab" href="#/" ${seccion === 'inicio' ? 'aria-current="page"' : ''}>${ic.retos}Retos</a>
    <a class="tab tab-cam" href="#/capturar" aria-label="Capturar" ${seccion === 'capturar' ? 'aria-current="page"' : ''}>${ic.camara}</a>
    <a class="tab" href="#/aportes" ${seccion === 'aportes' ? 'aria-current="page"' : ''}>${ic.aportes}Aportes</a>`;
}

async function enrutar() {
  const ruta = location.hash.replace(/^#/, '') || '/';
  if (typeof limpiar === 'function') limpiar();
  limpiar = null;
  for (const [patron, vista, seccion] of RUTAS) {
    const m = ruta.match(patron);
    if (!m) continue;
    pintarNavegacion(seccion);
    window.scrollTo(0, 0);
    try {
      limpiar = await vista(raiz, ...m.slice(1));
    } catch (e) {
      console.error(e);
      raiz.innerHTML = `<div class="card"><p class="sub">Algo salió mal</p><p class="muted small">${esc(e.message)}</p><a class="btn btn-block" href="#/">Volver al inicio</a></div>`;
    }
    return;
  }
  ir('/');
}

async function arrancar() {
  pintarCabecera();
  try {
    const [estadoApp, retos, metricas] = await Promise.all([api('/api/estado'), api('/api/retos'), api('/api/metricas')]);
    estado.ia = estadoApp.ia;
    estado.retos = retos;
    estado.metricas = metricas;
  } catch (e) {
    raiz.innerHTML = `<div class="card"><p class="sub">No hay conexión con el servidor</p><p class="muted small">Revisa que Ogeo esté corriendo (python run.py).</p></div>`;
    return;
  }
  pintarCabecera();
  window.addEventListener('hashchange', enrutar);
  enrutar();
}

arrancar();
