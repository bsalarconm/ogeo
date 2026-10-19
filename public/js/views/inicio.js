import { estado } from '../app.js';
import { esc } from '../util.js';
import { escenaInicio, glifos } from '../arte.js';

export function tarjetaReto(r, progreso) {
  const hechos = progreso?.total ?? 0;
  const avance = Math.min(100, Math.round((hechos / r.meta) * 100));
  return `
    <a class="reto" href="#/reto/${esc(r.id)}">
      <div class="reto-top">
        ${glifos[r.id] || ''}
        <h3>${esc(r.titulo)}</h3>
      </div>
      <p>${esc(r.resumen)}</p>
      <div class="reto-foot">
        <div class="progress ${esc(r.color)}"><span style="width:${avance}%"></span></div>
        <span class="reto-count">${hechos} / ${r.meta}</span>
      </div>
    </a>`;
}

export async function vistaInicio(raiz) {
  const porReto = Object.fromEntries((estado.metricas?.por_reto || []).map((p) => [p.id, p]));
  raiz.innerHTML = `
    <section>
      <p class="eyebrow">Mapeo asistido por IA</p>
      <h1 class="display">Mapea lo que ves.</h1>
      <p class="sub">Toma una foto, la IA te sugiere cómo describirla en OpenStreetMap y <b style="font-weight:500">tú decides</b> qué llega al mapa.</p>
      <div class="hero-art">${escenaInicio}</div>
    </section>

    <section class="section">
      <h2 class="heading">Retos de hoy</h2>
      <p class="muted" style="margin:0 0 20px">Elige uno y sal a la calle. Cada aporte validado suma puntos.</p>
      ${estado.retos.map((r) => tarjetaReto(r, porReto[r.id])).join('')}
    </section>

    <section class="section">
      <div class="card">
        <span class="ai-badge"><span class="dot grass"></span>IA asistida, no edición automática</span>
        <h2 class="heading-sm">Así funciona</h2>
        <div class="how">
          <div class="how-step"><span class="how-num">1</span><div><h4>Fotografía</h4><p>Captura el elemento con tu ubicación.</p></div></div>
          <div class="how-step"><span class="how-num">2</span><div><h4>La IA sugiere</h4><p>Texto, categoría y etiquetas OSM con su nivel de confianza.</p></div></div>
          <div class="how-step"><span class="how-num">3</span><div><h4>Tú validas</h4><p>Confirmas, corriges o descartas. Nada se publica sin ti.</p></div></div>
          <div class="how-step"><span class="how-num">4</span><div><h4>Mapa abierto</h4><p>Exportas aportes trazables para subirlos a OSM.</p></div></div>
        </div>
      </div>
    </section>

    <footer class="footer-band">
      <h2 class="heading-sm">Más personas cuidando el mapa.</h2>
      <p class="small">Ogeo es un prototipo para State of the Map Latam 2026. Datos © colaboradores de OpenStreetMap.</p>
    </footer>`;
}
