import { estado, refrescarMetricas } from '../app.js';
import { api, esc, aviso, hace, pct } from '../util.js';
import { ic, vacio } from '../arte.js';

const NOMBRE_DECISION = { aceptada: 'Aceptada', corregida: 'Corregida', descartada: 'Descartada' };

function titulo(o) {
  const t = o.etiquetas_finales || {};
  if (t.name) return t.name;
  return o.ia?.sugerencia?.elemento || 'Aporte';
}

function itemObservacion(o, retos) {
  const reto = retos.find((r) => r.id === o.reto_id);
  const etiquetas = Object.entries(o.etiquetas_finales || {});
  return `
    <article class="obs" data-id="${esc(o.id)}">
      <img src="${esc(o.foto_url)}" alt="" loading="lazy">
      <div style="min-width:0">
        <span class="status ${esc(o.decision)}">${NOMBRE_DECISION[o.decision] || o.decision}</span>
        <h4>${esc(titulo(o))}</h4>
        <div class="tags">${
          etiquetas.length
            ? etiquetas.map(([k, v]) => `<span class="tag-chip">${esc(k)}=${esc(v)}</span>`).join('')
            : `<span class="small muted">Sin etiquetas</span>`
        }</div>
        <div class="obs-foot">
          <span class="micro muted">${esc(reto?.titulo || '')} · ${hace(o.validada_en)}</span>
          <button class="link-btn micro" data-borrar="${esc(o.id)}">Eliminar</button>
        </div>
      </div>
    </article>`;
}

export async function vistaAportes(raiz) {
  const [m, lista] = await Promise.all([refrescarMetricas(), api('/api/observaciones')]);

  if (!lista.length) {
    raiz.innerHTML = `
      <p class="eyebrow">Tu progreso</p>
      <h1 class="heading">Tus aportes.</h1>
      <div class="card empty" style="margin-top:20px">
        ${vacio}
        <p class="sub">Todavía no hay aportes</p>
        <p class="muted small">Elige un reto, toma una foto y valida lo que sugiere la IA.</p>
        <a class="btn btn-action btn-block" href="#/capturar" style="margin-top:12px">Hacer mi primer aporte<span class="dot"></span></a>
      </div>`;
    return;
  }

  const n = m.nivel;
  const avance = n.hasta ? Math.round(((m.puntos - n.desde) / (n.hasta - n.desde)) * 100) : 100;

  raiz.innerHTML = `
    <p class="eyebrow">Tu progreso</p>
    <h1 class="heading">Tus aportes.</h1>

    <div class="stats" style="margin-top:20px">
      <div class="stat feature"><b>${m.aportes}</b><span>aportes listos para OSM</span></div>
      <div class="stat"><b>${m.puntos}</b><span>puntos</span></div>
      <div class="stat"><b>${pct(m.precision_etiquetas)}</b><span>de etiquetas de la IA aceptadas sin cambios</span></div>
      <div class="stat"><b>${pct(m.requirieron_correccion)}</b><span>de aportes requirieron corrección humana</span></div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="level"><span class="level-name">${esc(n.actual)}</span><span class="small muted">${n.siguiente ? `${n.faltan} pts para ${esc(n.siguiente)}` : 'Nivel máximo'}</span></div>
      <div class="progress grass" style="margin-top:14px"><span style="width:${avance}%"></span></div>
    </div>

    <section class="section">
      <h2 class="heading-sm">Por reto</h2>
      <div class="card">
        ${m.por_reto
          .map(
            (r) => `
          <div class="reto-line">
            <span style="display:flex;align-items:center;gap:10px"><span class="dot ${esc(r.color)}"></span>${esc(r.titulo)}</span>
            <span class="muted">${r.total}/${r.meta}${r.corregida ? ` · ${r.corregida} ${r.corregida === 1 ? 'corregida' : 'corregidas'}` : ''}</span>
            <div class="progress ${esc(r.color)}"><span style="width:${Math.min(100, Math.round((r.total / r.meta) * 100))}%"></span></div>
          </div>`
          )
          .join('')}
      </div>
    </section>

    <section class="section">
      <h2 class="heading-sm">Llévalo a OpenStreetMap</h2>
      <div class="notice" style="margin-bottom:14px">${ic.pin}<span>Ogeo no edita OSM por ti. Abre el archivo en JOSM, revísalo con calma y súbelo con tu cuenta.</span></div>
      <div class="export">
        <a class="btn btn-ink btn-block" href="/api/exportar/osm" download>Descargar para JOSM (.osm)<span class="dot"></span></a>
        <div class="btn-row">
          <a class="btn btn-ghost" href="/api/exportar/geojson" download>GeoJSON</a>
          <a class="btn btn-ghost" href="/api/exportar/csv" download>CSV del piloto</a>
        </div>
      </div>
    </section>

    <section class="section">
      <h2 class="heading-sm">Historial</h2>
      <div id="lista">${lista.map((o) => itemObservacion(o, estado.retos)).join('')}</div>
    </section>`;

  raiz.querySelector('#lista').addEventListener('click', async (e) => {
    const id = e.target.closest('[data-borrar]')?.dataset.borrar;
    if (!id || !confirm('¿Eliminar este aporte? Esta acción no se puede deshacer.')) return;
    let token = sessionStorage.getItem('ogeo_admin_token') || '';
    if (!token) {
      token = (prompt('Para eliminar, escribe el token de administración:') || '').trim();
      if (!token) return;
      sessionStorage.setItem('ogeo_admin_token', token);
    }
    try {
      await api(`/api/observaciones/${id}`, { method: 'DELETE', headers: { 'X-Admin-Token': token } });
      aviso('Aporte eliminado');
      vistaAportes(raiz);
    } catch (err) {
      sessionStorage.removeItem('ogeo_admin_token');
      aviso(err.message);
    }
  });
}
