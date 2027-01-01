// Servidor de Ogeo: API + archivos estáticos de la web móvil.
// Sin dependencias: solo Node 18 o superior.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarEnv } from './env.js';
import { RETOS, buscarReto } from './retos.js';
import { analizarImagen, estadoIA } from './ai.js';
import * as store from './store.js';
import { calcularMetricas, compararEtiquetas, clasificar, PUNTOS } from './metricas.js';
import { aGeoJSON, aOSM, aCSV } from './exportar.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
cargarEnv(RAIZ);
await store.iniciarStore(RAIZ);

const PUERTO = Number(process.env.PORT) || 8787;
const PUBLICO = path.join(RAIZ, 'public');
const LIMITE_CUERPO = 12 * 1024 * 1024;
const LIMITE_JSON = 64 * 1024;
const VERSION = '0.1.0';
const VENTANA_MS = 60_000;
const LIMITE_API = 180;
const LIMITE_ANALIZAR = 12;
const LIMITE_VALIDAR = 40;
const LIMITE_ADMIN = 30;
const ventanas = new Map();

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

// ---------- utilidades HTTP ----------

function responderJSON(res, estado, datos) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(datos));
}

function descargar(res, nombre, tipo, contenido) {
  res.writeHead(200, {
    'Content-Type': tipo,
    'Content-Disposition': `attachment; filename="${nombre}"`,
    'Cache-Control': 'no-store'
  });
  res.end(contenido);
}

function ipCliente(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return forwarded || req.socket.remoteAddress || 'desconocida';
}

function limitar(ip, clave, maximo) {
  const ahora = Date.now();
  if (ventanas.size > 4000) {
    for (const [k, v] of ventanas) if (ahora - v.inicio > VENTANA_MS) ventanas.delete(k);
  }
  const id = `${clave}:${ip}`;
  let entrada = ventanas.get(id);
  if (!entrada || ahora - entrada.inicio > VENTANA_MS) {
    entrada = { inicio: ahora, n: 0 };
    ventanas.set(id, entrada);
  }
  entrada.n += 1;
  return entrada.n <= maximo;
}

function tokenAdminConfigurado() {
  return String(process.env.ADMIN_TOKEN || '').trim();
}

function tokenDePeticion(req) {
  const auth = String(req.headers.authorization || '');
  if (/^bearer\s+/i.test(auth)) return auth.replace(/^bearer\s+/i, '').trim();
  const header = req.headers['x-admin-token'];
  return header ? String(header).trim() : '';
}

function tokenCoincide(recibido, esperado) {
  const a = crypto.createHash('sha256').update(recibido).digest();
  const b = crypto.createHash('sha256').update(esperado).digest();
  return crypto.timingSafeEqual(a, b);
}

// Operaciones destructivas o administrativas. Sin ADMIN_TOKEN se rechazan.
function exigirAdmin(req, res) {
  const esperado = tokenAdminConfigurado();
  if (!esperado) {
    responderJSON(res, 403, { error: 'Operación administrativa desactivada: falta ADMIN_TOKEN.' });
    return false;
  }
  const recibido = tokenDePeticion(req);
  if (!recibido || !tokenCoincide(recibido, esperado)) {
    responderJSON(res, 401, { error: 'Se requiere un token de administración.' });
    return false;
  }
  return true;
}

function leerCuerpo(req, limite = LIMITE_CUERPO) {
  return new Promise((resolve, reject) => {
    let cerrado = false;
    const fallar = (err) => {
      if (cerrado) return;
      cerrado = true;
      reject(err);
    };
    const declarado = Number(req.headers['content-length']);
    if (Number.isFinite(declarado) && declarado > limite) {
      fallar(Object.assign(new Error('El cuerpo de la petición es demasiado grande.'), { status: 413 }));
      req.resume();
      return;
    }
    const partes = [];
    let tam = 0;
    req.on('data', (c) => {
      if (cerrado) return;
      tam += c.length;
      if (tam > limite) {
        fallar(Object.assign(new Error('El cuerpo de la petición es demasiado grande.'), { status: 413 }));
        req.resume();
      } else partes.push(c);
    });
    req.on('end', () => {
      if (cerrado) return;
      try {
        const texto = Buffer.concat(partes).toString('utf8');
        const datos = texto ? JSON.parse(texto) : {};
        cerrado = true;
        resolve(datos);
      } catch {
        fallar(Object.assign(new Error('Cuerpo JSON inválido.'), { status: 400 }));
      }
    });
    req.on('error', fallar);
  });
}

function servirArchivo(res, base, relativo, cachear) {
  const destino = path.normalize(path.join(base, relativo));
  if (!destino.startsWith(base)) return false;
  if (!fs.existsSync(destino) || !fs.statSync(destino).isFile()) return false;
  const tipo = TIPOS[path.extname(destino).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': cachear ? 'public, max-age=86400' : 'no-cache' });
  fs.createReadStream(destino).pipe(res);
  return true;
}

const numero = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);

// Vista pública de una observación (sin datos internos innecesarios).
function vista(o) {
  return {
    id: o.id,
    reto_id: o.reto_id,
    estado: o.estado,
    decision: o.decision,
    puntos: o.puntos,
    lat: o.lat,
    lon: o.lon,
    precision_m: o.precision_m,
    nota: o.nota,
    foto_url: o.foto ? `/fotos/${o.foto}` : null,
    creada_en: o.creada_en,
    validada_en: o.validada_en,
    ia: o.ia,
    etiquetas_finales: o.etiquetas_finales,
    comparacion: o.comparacion
  };
}

// ---------- rutas de la API ----------

async function api(req, res, url) {
  const { pathname } = url;
  const m = req.method;
  const ip = ipCliente(req);

  if (!limitar(ip, 'api', LIMITE_API)) {
    res.setHeader('Retry-After', '60');
    return responderJSON(res, 429, { error: 'Demasiadas peticiones. Espera un momento.' });
  }

  // PUT, PATCH y DELETE son administrativas: hace falta ADMIN_TOKEN.
  if (m === 'PUT' || m === 'PATCH' || m === 'DELETE') {
    if (!limitar(ip, 'admin', LIMITE_ADMIN)) {
      res.setHeader('Retry-After', '60');
      return responderJSON(res, 429, { error: 'Demasiadas peticiones. Espera un momento.' });
    }
    if (!exigirAdmin(req, res)) return;
  }

  if (m === 'GET' && pathname === '/api/estado') {
    return responderJSON(res, 200, { app: 'Ogeo', version: VERSION, ia: estadoIA(), store: store.infoStore() });
  }

  if (m === 'GET' && pathname === '/api/retos') {
    return responderJSON(res, 200, RETOS.map(({ contexto_ia, ...r }) => r));
  }

  // 1) Analizar: recibe la foto, la guarda y devuelve la sugerencia de la IA.
  if (m === 'POST' && pathname === '/api/analizar') {
    if (!limitar(ip, 'analizar', LIMITE_ANALIZAR)) {
      res.setHeader('Retry-After', '60');
      return responderJSON(res, 429, { error: 'Demasiadas fotos seguidas. Espera un momento.' });
    }
    const cuerpo = await leerCuerpo(req, LIMITE_CUERPO);
    const reto = buscarReto(cuerpo.reto_id);
    if (!reto) return responderJSON(res, 400, { error: 'Reto desconocido.' });
    const coincidencia = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(cuerpo.imagen || '');
    if (!coincidencia) return responderJSON(res, 400, { error: 'Falta la foto.' });
    const [, mime, base64] = coincidencia;
    const lat = numero(cuerpo.lat);
    const lon = numero(cuerpo.lon);
    const nota = String(cuerpo.nota || '').slice(0, 500);

    const ia = await analizarImagen({ imagenBase64: base64, mime, reto, nota, lat, lon });
    const id = store.nuevoId();
    const foto = await store.guardarFoto(id, Buffer.from(base64, 'base64'), reto.id, mime);
    const obs = await store.crear({
      id,
      reto_id: reto.id,
      estado: 'pendiente',
      lat,
      lon,
      precision_m: numero(cuerpo.precision_m),
      nota,
      foto,
      creada_en: new Date().toISOString(),
      ia
    });
    return responderJSON(res, 200, vista(obs));
  }

  // 2) Validar: la persona confirma, corrige o descarta la sugerencia.
  const mValidar = pathname.match(/^\/api\/observaciones\/([a-f0-9]+)\/validar$/);
  if (m === 'POST' && mValidar) {
    if (!limitar(ip, 'validar', LIMITE_VALIDAR)) {
      res.setHeader('Retry-After', '60');
      return responderJSON(res, 429, { error: 'Demasiadas peticiones. Espera un momento.' });
    }
    const obs = await store.obtener(mValidar[1]);
    if (!obs) return responderJSON(res, 404, { error: 'Observación no encontrada.' });
    // La primera validación forma parte del envío público. Reescribir un aporte ya validado es una actualización.
    if (obs.estado !== 'pendiente' && !exigirAdmin(req, res)) return;
    const cuerpo = await leerCuerpo(req, LIMITE_JSON);
    const descartada = cuerpo.decision === 'descartar';
    const finales = {};
    for (const [k, v] of Object.entries(descartada ? {} : cuerpo.etiquetas || {})) {
      const clave = String(k).trim();
      const valor = String(v ?? '').trim();
      if (clave && valor) finales[clave] = valor;
    }
    if (!descartada && Object.keys(finales).length === 0) {
      return responderJSON(res, 400, { error: 'Deja al menos una etiqueta o descarta el aporte.' });
    }
    const lat = numero(cuerpo.lat) ?? obs.lat;
    const lon = numero(cuerpo.lon) ?? obs.lon;
    if (!descartada && (lat === null || lon === null)) {
      return responderJSON(res, 400, { error: 'Ubica el punto en el mapa antes de confirmar.' });
    }
    const comparacion = compararEtiquetas(obs.ia.sugerencia.etiquetas, finales);
    const decision = clasificar(descartada, comparacion);
    const cambios = {
      estado: 'validada',
      decision,
      etiquetas_finales: finales,
      comparacion,
      lat,
      lon,
      nota: cuerpo.nota !== undefined ? String(cuerpo.nota).slice(0, 500) : obs.nota,
      punto_movido: lat !== obs.lat || lon !== obs.lon,
      puntos: PUNTOS[decision],
      validada_en: new Date().toISOString()
    };
    // Solo la transición pendiente → validada es pública. Si otra petición ganó la carrera, hace falta ADMIN_TOKEN.
    let actualizada = obs.estado === 'pendiente' ? await store.actualizarSiPendiente(obs.id, cambios) : null;
    if (!actualizada) {
      const actual = await store.obtener(obs.id);
      if (!actual) return responderJSON(res, 404, { error: 'Observación no encontrada.' });
      if (!exigirAdmin(req, res)) return;
      actualizada = await store.actualizar(obs.id, cambios);
    }
    return responderJSON(res, 200, { observacion: vista(actualizada), metricas: calcularMetricas(await store.listar()) });
  }

  if (m === 'GET' && pathname === '/api/observaciones') {
    const todas = (await store.listar()).filter((o) => o.estado === 'validada');
    todas.sort((a, b) => (b.validada_en || '').localeCompare(a.validada_en || ''));
    return responderJSON(res, 200, todas.map(vista));
  }

  const mObs = pathname.match(/^\/api\/observaciones\/([a-f0-9]+)$/);
  if (mObs && m === 'GET') {
    const obs = await store.obtener(mObs[1]);
    return obs ? responderJSON(res, 200, vista(obs)) : responderJSON(res, 404, { error: 'No encontrada.' });
  }
  if (mObs && m === 'DELETE') {
    const ok = await store.eliminar(mObs[1]);
    return responderJSON(res, ok ? 200 : 404, { ok });
  }

  if (m === 'GET' && pathname === '/api/metricas') {
    return responderJSON(res, 200, calcularMetricas(await store.listar()));
  }

  if (m === 'GET' && pathname === '/api/exportar/geojson') {
    return descargar(res, 'ogeo-aportes.geojson', 'application/geo+json', JSON.stringify(aGeoJSON(await store.listar()), null, 2));
  }
  if (m === 'GET' && pathname === '/api/exportar/osm') {
    return descargar(res, 'ogeo-aportes.osm', 'application/xml', aOSM(await store.listar()));
  }
  if (m === 'GET' && pathname === '/api/exportar/csv') {
    return descargar(res, 'ogeo-piloto.csv', 'text/csv; charset=utf-8', '﻿' + aCSV(await store.listar()));
  }

  return responderJSON(res, 404, { error: 'Ruta no encontrada.' });
}

// ---------- servidor ----------

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/fotos/')) {
      const ruta = decodeURIComponent(url.pathname.slice(7));
      // Supabase: redirigir a una URL firmada temporal del bucket privado.
      const firmada = await store.urlFirmadaFoto(ruta);
      if (firmada) {
        res.writeHead(302, { Location: firmada, 'Cache-Control': 'no-store' });
        return res.end();
      }
      // JSON local: servir el binario directo.
      const foto = await store.leerFoto(ruta);
      if (foto) {
        res.writeHead(200, { 'Content-Type': foto.tipo, 'Cache-Control': 'public, max-age=86400' });
        return res.end(foto.buffer);
      }
      return responderJSON(res, 404, { error: 'Foto no encontrada.' });
    }
    const relativo = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    if (servirArchivo(res, PUBLICO, relativo, false)) return;
    // Cualquier otra ruta devuelve la app (navegación del lado del cliente).
    servirArchivo(res, PUBLICO, 'index.html', false);
  } catch (e) {
    const estado = e.status && e.status >= 400 && e.status < 600 ? (e.status === 429 ? 429 : e.status >= 500 ? 502 : e.status) : 500;
    console.error(`[${req.method} ${url.pathname}]`, e.message);
    if (!res.headersSent) responderJSON(res, estado, { error: e.message || 'Error interno.' });
  }
});

function ipLocal() {
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  }
  return null;
}

servidor.listen(PUERTO, '0.0.0.0', () => {
  const ia = estadoIA();
  const st = store.infoStore();
  const ip = ipLocal();
  console.log('');
  console.log('  Ogeo está corriendo');
  console.log(`  ➜ En este computador:  http://localhost:${PUERTO}`);
  if (ip) console.log(`  ➜ En tu red (celular):  http://${ip}:${PUERTO}`);
  console.log(`  ➜ IA: ${ia.proveedor === 'mock' ? 'modo demo (sin clave)' : `${ia.proveedor} · ${ia.modelo}`}${ia.listo ? '' : ` · FALTA: ${ia.faltantes.join(', ')}`}`);
  console.log(`  ➜ Datos: ${st.backend === 'supabase' ? `Supabase (${st.detalle})` : 'archivos locales (data/)'}`);
  console.log(`  ➜ Admin: ${tokenAdminConfigurado() ? 'ADMIN_TOKEN configurado' : 'sin ADMIN_TOKEN (eliminar y reescribir aportes queda bloqueado)'}`);
  console.log('');
});
