import { estado, ir, refrescarMetricas } from '../app.js';
import { api, esc, aviso, medidor, nivelConfianza } from '../util.js';
import { ic, celebracion } from '../arte.js';

const CENTRO_BOGOTA = [4.5981, -74.0758];

const iconoPin = () =>
  window.L.divIcon({
    className: 'pin-icon',
    iconSize: [36, 46],
    iconAnchor: [18, 44],
    html: `<svg viewBox="0 0 36 46" width="36" height="46"><path d="M18 44 C6 30 3 24 3 17 a15 15 0 0 1 30 0 c0 7 -3 13 -15 27Z" fill="#ff705d" stroke="#2c2e2a" stroke-width="3" stroke-linejoin="round"/><circle cx="18" cy="17" r="5.5" fill="#fff" stroke="#2c2e2a" stroke-width="2"/></svg>`
  });

export async function vistaValidar(raiz, id) {
  const obs = await api(`/api/observaciones/${id}`);
  if (obs.estado === 'validada') return ir('/aportes');
  const reto = estado.retos.find((r) => r.id === obs.reto_id);
  const s = obs.ia.sugerencia;

  const filas = s.etiquetas.map((e) => ({
    clave: e.clave,
    valor: e.valor,
    original: `${e.clave}=${e.valor}`,
    confianza: e.confianza,
    evidencia: e.evidencia,
    sugerida: true,
    quitada: false
  }));
  const punto = { lat: obs.lat, lon: obs.lon };

  raiz.innerHTML = `
    <a class="back" href="#/reto/${esc(obs.reto_id)}">${ic.atras}${esc(reto?.titulo || 'Reto')}</a>

    <div class="ai-head">
      <img src="${esc(obs.foto_url)}" alt="Tu foto">
      <div>
        <span class="ai-badge"><span class="dot grass"></span>Sugerencia · tú decides</span>
        <h1 class="heading-sm" style="margin:0 0 8px">${esc(s.elemento)}</h1>
        <div style="display:flex;align-items:center;gap:10px" class="small">${medidor(s.confianza_global)}<span class="muted">Confianza ${nivelConfianza(s.confianza_global)}</span></div>
      </div>
    </div>

    <div class="card" style="margin-top:20px">
      <dl class="kv">
        <dt>Texto detectado</dt><dd>${s.texto_detectado ? esc(s.texto_detectado) : '<span class="muted" style="font-weight:400">ninguno</span>'}</dd>
        <dt>Categoría</dt><dd>${esc(s.categoria || '—')}</dd>
        <dt>Subcategoría</dt><dd>${esc(s.subcategoria || '—')}</dd>
      </dl>
    </div>

    ${
      s.advertencias.length || !s.es_mapeable
        ? `<div class="notice" style="margin-top:12px">${ic.alerta}<div>${!s.es_mapeable ? '<p style="margin:0 0 6px"><b style="font-weight:500">La IA no ve un elemento mapeable para este reto.</b></p>' : ''}${s.advertencias.map((a) => `<p style="margin:0">${esc(a)}</p>`).join('')}</div></div>`
        : ''
    }

    <section class="section" style="margin-top:40px">
      <h2 class="heading-sm">Etiquetas para OSM</h2>
      <p class="muted small" style="margin:-4px 0 16px">Toca el texto para corregirlo. Con el botón verde mantienes o quitas cada etiqueta.</p>
      <div id="filas"></div>
      <button class="btn btn-ghost btn-block" id="agregar" style="margin-top:12px">${ic.mas}Añadir etiqueta</button>
    </section>

    <section class="section" style="margin-top:40px">
      <h2 class="heading-sm">Ubicación</h2>
      <p class="muted small" style="margin:-4px 0 14px" id="ayuda-mapa"></p>
      <div class="map" id="mapa"></div>
    </section>

    <section class="section" style="margin-top:32px">
      <label class="field-label" for="nota">Nota</label>
      <textarea class="textarea" id="nota" maxlength="500">${esc(obs.nota || '')}</textarea>
    </section>

    <div class="stack" style="margin-top:28px">
      <button class="btn btn-action btn-block" id="confirmar">Confirmar aporte<span class="dot"></span></button>
      <button class="btn btn-ghost btn-block" id="descartar">Descartar</button>
      <p class="muted micro" style="text-align:center">Analizado con ${esc(obs.ia.modelo)} en ${(obs.ia.ms / 1000).toFixed(1)} s</p>
    </div>`;

  // ── Etiquetas editables ──
  const contenedor = raiz.querySelector('#filas');

  function meta(f) {
    if (!f.sugerida) return `<span class="tag-new">Nueva</span><span>agregada por ti</span>`;
    const editada = `${f.clave}=${f.valor}` !== f.original;
    if (f.quitada) return `<span>Quitada · la IA sugirió <b style="font-weight:500">${esc(f.original)}</b></span>`;
    if (editada) return `<span class="tag-new">Corregida</span><span>la IA sugirió ${esc(f.original)}</span>`;
    return `${medidor(f.confianza)}<span>${nivelConfianza(f.confianza)} · ${esc(f.evidencia || 'sin evidencia')}</span>`;
  }

  function pintarFilas() {
    contenedor.innerHTML = filas.length
      ? filas
          .map(
            (f, i) => `
        <div class="tag-row ${f.quitada ? 'quitada' : ''}" data-i="${i}">
          <div class="tag-main">
            <div class="tag-inputs">
              <input data-campo="clave" value="${esc(f.clave)}" placeholder="clave" aria-label="Clave" autocapitalize="off" autocorrect="off" spellcheck="false" ${f.quitada ? 'disabled' : ''}>
              <span class="eq">=</span>
              <input data-campo="valor" value="${esc(f.valor)}" placeholder="valor" aria-label="Valor" autocapitalize="off" spellcheck="false" ${f.quitada ? 'disabled' : ''}>
            </div>
            <button class="tag-toggle" data-accion="alternar" aria-label="${f.quitada ? 'Restaurar etiqueta' : 'Quitar etiqueta'}">${f.quitada ? ic.mas : ic.check}</button>
          </div>
          <div class="tag-meta">${meta(f)}</div>
        </div>`
          )
          .join('')
      : `<p class="muted small">La IA no sugirió etiquetas. Añade las que conozcas o descarta el aporte.</p>`;
  }
  pintarFilas();

  contenedor.addEventListener('input', (e) => {
    const fila = e.target.closest('.tag-row');
    if (!fila) return;
    const f = filas[+fila.dataset.i];
    f[e.target.dataset.campo] = e.target.value.trim();
    fila.querySelector('.tag-meta').innerHTML = meta(f);
  });
  contenedor.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-accion="alternar"]');
    if (!boton) return;
    const i = +boton.closest('.tag-row').dataset.i;
    if (!filas[i].sugerida && !filas[i].quitada) filas.splice(i, 1);
    else filas[i].quitada = !filas[i].quitada;
    pintarFilas();
  });
  raiz.querySelector('#agregar').addEventListener('click', () => {
    filas.push({ clave: '', valor: '', sugerida: false, quitada: false });
    pintarFilas();
    contenedor.querySelector('.tag-row:last-child input')?.focus();
  });

  // ── Mapa (Leaflet con teselas de OSM) ──
  const ayuda = raiz.querySelector('#ayuda-mapa');
  const divMapa = raiz.querySelector('#mapa');
  let mapa;
  const textoAyuda = () =>
    (ayuda.textContent = punto.lat == null ? 'Toca el mapa para ubicar el elemento.' : 'Arrastra el pin si la ubicación no es exacta.');

  if (window.L) {
    const tiene = punto.lat != null;
    mapa = window.L.map(divMapa, { zoomControl: false }).setView(tiene ? [punto.lat, punto.lon] : CENTRO_BOGOTA, tiene ? 19 : 16);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapa);
    let marcador = null;
    const poner = (latlng) => {
      punto.lat = latlng.lat;
      punto.lon = latlng.lng;
      if (!marcador) {
        marcador = window.L.marker(latlng, { draggable: true, icon: iconoPin() }).addTo(mapa);
        marcador.on('dragend', () => poner(marcador.getLatLng()));
      } else marcador.setLatLng(latlng);
      textoAyuda();
    };
    if (tiene) poner({ lat: punto.lat, lng: punto.lon });
    mapa.on('click', (e) => poner(e.latlng));
    setTimeout(() => mapa.invalidateSize(), 120);
  } else {
    divMapa.className = 'map-fallback';
    divMapa.innerHTML = `
      <input class="input" id="lat" inputmode="decimal" placeholder="Latitud" value="${punto.lat ?? ''}">
      <input class="input" id="lon" inputmode="decimal" placeholder="Longitud" value="${punto.lon ?? ''}">`;
    divMapa.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value.replace(',', '.'));
      punto[e.target.id] = Number.isFinite(v) ? v : null;
    });
    ayuda.textContent = 'El mapa no cargó (sin internet). Escribe las coordenadas.';
  }
  if (window.L) textoAyuda();

  // ── Acciones ──
  async function enviar(decision) {
    const etiquetas = {};
    for (const f of filas) if (!f.quitada && f.clave && f.valor) etiquetas[f.clave] = f.valor;
    const botones = raiz.querySelectorAll('#confirmar, #descartar');
    botones.forEach((b) => (b.disabled = true));
    try {
      const r = await api(`/api/observaciones/${id}/validar`, {
        method: 'POST',
        body: { decision, etiquetas, lat: punto.lat, lon: punto.lon, nota: raiz.querySelector('#nota').value }
      });
      estado.ultimoResultado = r;
      await refrescarMetricas();
      ir(`/listo/${id}`);
    } catch (e) {
      botones.forEach((b) => (b.disabled = false));
      aviso(e.message, 4500);
    }
  }

  raiz.querySelector('#confirmar').addEventListener('click', () => {
    if (punto.lat == null) return aviso('Ubica el punto en el mapa antes de confirmar.');
    enviar('confirmar');
  });
  raiz.querySelector('#descartar').addEventListener('click', () => {
    if (confirm('¿Descartar este aporte? Queda registrado para medir a la IA, pero no se exporta a OSM.')) enviar('descartar');
  });

  return () => mapa?.remove();
}

const MENSAJE = {
  aceptada: ['La IA acertó.', 'Confirmaste su sugerencia tal cual. Un dato más, verificado por una persona.'],
  corregida: ['Corregiste a la IA.', 'Justo eso hace valioso este mapa: tu conocimiento del lugar mejora lo que la máquina ve.'],
  descartada: ['Descartar también es cuidar.', 'Evitaste un dato dudoso. Lo usaremos para medir dónde falla la IA.']
};

export async function vistaListo(raiz, id) {
  let r = estado.ultimoResultado;
  if (!r || r.observacion.id !== id) {
    const observacion = await api(`/api/observaciones/${id}`);
    r = { observacion, metricas: estado.metricas };
  }
  const o = r.observacion;
  const m = r.metricas || estado.metricas;
  const [titulo, texto] = MENSAJE[o.decision] || MENSAJE.aceptada;
  const n = m.nivel;
  const avance = n.hasta ? Math.round(((m.puntos - n.desde) / (n.hasta - n.desde)) * 100) : 100;

  raiz.innerHTML = `
    <div class="celebrate">
      ${celebracion}
      <p class="big-number">+${o.puntos}</p>
      <p class="eyebrow" style="margin-top:4px">puntos</p>
      <h1 class="heading-sm" style="margin-top:24px">${titulo}</h1>
      <p class="muted" style="max-width:340px;margin:0 auto">${texto}</p>
    </div>

    <div class="card" style="margin-top:32px">
      <div class="level"><span class="level-name">${esc(n.actual)}</span><span class="small muted">${m.puntos} pts</span></div>
      <div class="progress grass" style="margin:14px 0 10px"><span style="width:${avance}%"></span></div>
      <p class="small muted" style="margin:0">${n.siguiente ? `Te faltan ${n.faltan} puntos para ser <b style="font-weight:500;color:var(--ink)">${esc(n.siguiente)}</b>.` : 'Llegaste al nivel más alto. Gracias por cuidar el mapa.'}</p>
    </div>

    <div class="stack" style="margin-top:24px">
      <a class="btn btn-action btn-block" href="#/reto/${esc(o.reto_id)}">Otro aporte en este reto<span class="dot"></span></a>
      <a class="btn btn-ghost btn-block" href="#/aportes">Ver mis aportes</a>
    </div>`;
}
