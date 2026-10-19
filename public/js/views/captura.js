import { estado, ir } from '../app.js';
import { api, esc, aviso, comprimirFoto, seguirUbicacion } from '../util.js';
import { camara, pensando, ic } from '../arte.js';
import { tarjetaReto } from './inicio.js';

export async function vistaElegir(raiz) {
  const porReto = Object.fromEntries((estado.metricas?.por_reto || []).map((p) => [p.id, p]));
  raiz.innerHTML = `
    <p class="eyebrow">Nuevo aporte</p>
    <h1 class="heading">¿Qué vas a mapear?</h1>
    <p class="muted" style="margin:0 0 22px">El reto le da contexto a la IA para sugerir mejores etiquetas.</p>
    ${estado.retos.map((r) => tarjetaReto(r, porReto[r.id])).join('')}`;
}

const TEXTO_GPS = {
  buscando: ['buscando', 'stone', 'Buscando tu ubicación…'],
  lista: ['', 'grass', (g) => `Ubicación lista · ±${g.precision} m`],
  aproximada: ['', 'sunshine', (g) => `Ubicación aproximada · ±${g.precision} m (puedes ajustarla en el mapa)`],
  denegada: ['', 'coral', 'Sin permiso de ubicación. Marcarás el punto en el mapa.'],
  'no-disponible': ['', 'coral', 'Ubicación no disponible aquí. Marcarás el punto en el mapa.']
};

const MENSAJES = ['Leyendo letreros…', 'Reconociendo el elemento…', 'Buscando etiquetas OSM…', 'Calculando la confianza…'];

export async function vistaCaptura(raiz, retoId) {
  const reto = estado.retos.find((r) => r.id === retoId);
  if (!reto) return ir('/capturar');

  if (!estado.captura || estado.captura.retoId !== retoId) {
    estado.captura = { retoId, foto: null, nota: '', gps: { estado: 'buscando' } };
  }
  const cap = estado.captura;

  raiz.innerHTML = `
    <a class="back" href="#/capturar">${ic.atras}Retos</a>
    <p class="eyebrow">Reto</p>
    <h1 class="heading">${esc(reto.titulo)}</h1>

    <div class="card recessed" style="margin:18px 0 22px">
      <ol class="steps-list">${reto.instrucciones.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>
    </div>

    <label class="photo-drop" id="foto">
      <input type="file" accept="image/*" capture="environment" aria-label="Tomar foto">
      <div id="foto-vacia">${camara}<p class="sub" style="margin:0">Toca para tomar la foto</p><p class="muted small" style="margin:4px 0 0">o elegir una de tu galería</p></div>
    </label>

    <p class="gps" id="gps" style="margin:16px 4px 22px"></p>

    <label class="field-label" for="nota">Nota breve <span class="muted" style="font-weight:400">(opcional)</span></label>
    <textarea class="textarea" id="nota" maxlength="500" placeholder="Ej.: panadería abierta desde las 6 a. m., tiene rampa">${esc(cap.nota)}</textarea>

    <div style="margin-top:22px">
      <button class="btn btn-action btn-block" id="analizar" ${cap.foto ? '' : 'disabled'}>Analizar con IA<span class="dot"></span></button>
      <p class="muted micro" style="text-align:center;margin:12px 0 0">La IA solo sugiere. Nada se publica sin tu validación.</p>
    </div>`;

  const zonaFoto = raiz.querySelector('#foto');
  const boton = raiz.querySelector('#analizar');
  const gpsEl = raiz.querySelector('#gps');

  function pintarFoto() {
    zonaFoto.querySelector('img.preview')?.remove();
    zonaFoto.querySelector('.retake')?.remove();
    raiz.querySelector('#foto-vacia').hidden = !!cap.foto;
    if (cap.foto) {
      zonaFoto.insertAdjacentHTML('beforeend', `<img class="preview" src="${cap.foto}" alt="Foto capturada"><span class="retake">Cambiar foto</span>`);
    }
    boton.disabled = !cap.foto;
  }

  function pintarGPS() {
    const [clase, color, texto] = TEXTO_GPS[cap.gps.estado] || TEXTO_GPS['no-disponible'];
    gpsEl.className = `gps ${clase}`;
    gpsEl.innerHTML = `<span class="dot ${color}"></span>${esc(typeof texto === 'function' ? texto(cap.gps) : texto)}`;
  }

  pintarFoto();
  pintarGPS();

  zonaFoto.querySelector('input').addEventListener('change', async (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    try {
      cap.foto = await comprimirFoto(archivo);
      pintarFoto();
    } catch (err) {
      aviso(err.message);
    }
  });

  raiz.querySelector('#nota').addEventListener('input', (e) => (cap.nota = e.target.value));

  const detenerGPS = seguirUbicacion((g) => {
    if (g.lat !== undefined || !cap.gps.lat) cap.gps = g;
    pintarGPS();
  });

  let intervalo;
  boton.addEventListener('click', async () => {
    if (!cap.foto) return;
    const formulario = [...raiz.children];
    formulario.forEach((el) => (el.hidden = true));
    raiz.insertAdjacentHTML(
      'beforeend',
      `<div class="thinking" id="pensando">${pensando}<p class="heading-sm" id="msg" style="margin:0">${MENSAJES[0]}</p><p class="muted small">Esto toma unos segundos.</p></div>`
    );
    let i = 0;
    intervalo = setInterval(() => {
      const el = raiz.querySelector('#msg');
      if (el) el.textContent = MENSAJES[++i % MENSAJES.length];
    }, 1400);

    try {
      const obs = await api('/api/analizar', {
        method: 'POST',
        body: { reto_id: reto.id, imagen: cap.foto, nota: cap.nota, lat: cap.gps.lat, lon: cap.gps.lon, precision_m: cap.gps.precision }
      });
      clearInterval(intervalo);
      estado.captura = null;
      ir(`/validar/${obs.id}`);
    } catch (err) {
      clearInterval(intervalo);
      raiz.querySelector('#pensando')?.remove();
      formulario.forEach((el) => (el.hidden = false));
      aviso(err.message, 5000);
    }
  });

  return () => {
    detenerGPS();
    clearInterval(intervalo);
  };
}
