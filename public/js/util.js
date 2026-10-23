// Utilidades compartidas: escape de HTML, llamadas a la API, avisos, fotos y GPS.

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function api(ruta, opciones = {}) {
  const r = await fetch(ruta, {
    ...opciones,
    headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
  return datos;
}

let temporizador;
export function aviso(texto, ms = 3200) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = texto;
  requestAnimationFrame(() => el.classList.add('visible'));
  clearTimeout(temporizador);
  temporizador = setTimeout(() => el.classList.remove('visible'), ms);
}

// Reduce la foto (lado mayor máx. 1600 px, JPEG ~0.8) antes de enviarla.
// La misma imagen comprimida se usa para la IA y para subir a Supabase Storage:
// el backend la guarda tal cual, sin volver a procesarla.
export async function comprimirFoto(archivo, maximo = 1600, calidad = 0.8) {
  let fuente;
  try {
    fuente = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    fuente = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('No se pudo leer la foto.'));
      img.src = URL.createObjectURL(archivo);
    });
  }
  const escala = Math.min(1, maximo / Math.max(fuente.width, fuente.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(fuente.width * escala);
  lienzo.height = Math.round(fuente.height * escala);
  lienzo.getContext('2d').drawImage(fuente, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', calidad);
}

// Sigue la posición hasta lograr buena precisión (≤ 20 m) o agotar el tiempo.
export function seguirUbicacion(alCambiar) {
  if (!('geolocation' in navigator) || !window.isSecureContext) {
    alCambiar({ estado: 'no-disponible' });
    return () => {};
  }
  alCambiar({ estado: 'buscando' });
  let mejor = null;
  const id = navigator.geolocation.watchPosition(
    (p) => {
      const { latitude: lat, longitude: lon, accuracy } = p.coords;
      if (!mejor || accuracy < mejor.precision) {
        mejor = { estado: accuracy <= 20 ? 'lista' : 'aproximada', lat, lon, precision: Math.round(accuracy) };
        alCambiar(mejor);
      }
      if (accuracy <= 10) navigator.geolocation.clearWatch(id);
    },
    (e) => alCambiar({ estado: e.code === 1 ? 'denegada' : 'no-disponible' }),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 }
  );
  return () => navigator.geolocation.clearWatch(id);
}

export function hace(fechaISO) {
  if (!fechaISO) return '';
  const s = Math.round((Date.now() - new Date(fechaISO)) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.round(s / 60)} min`;
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`;
  return new Date(fechaISO).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}

export const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);

export function medidor(confianza, n = 5) {
  const on = Math.round(confianza * n);
  return `<span class="meter" aria-label="Confianza ${Math.round(confianza * 100)}%">${Array.from({ length: n }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</span>`;
}

export const nivelConfianza = (c) => (c >= 0.75 ? 'alta' : c >= 0.5 ? 'media' : 'baja');
