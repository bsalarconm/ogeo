// Exportación de aportes validados.
// Ogeo nunca edita OSM automáticamente: la persona revisa el archivo y lo sube con JOSM o iD.

const escaparXML = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const confirmadas = (obs) => obs.filter((o) => o.estado === 'validada' && o.decision !== 'descartada');

export function aGeoJSON(observaciones) {
  return {
    type: 'FeatureCollection',
    features: confirmadas(observaciones).map((o) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [o.lon, o.lat] },
      properties: {
        ...o.etiquetas_finales,
        'ogeo:id': o.id,
        'ogeo:reto': o.reto_id,
        'ogeo:decision': o.decision,
        'ogeo:confianza_ia': o.ia?.sugerencia?.confianza_global,
        'ogeo:modelo': o.ia?.modelo,
        'ogeo:fecha': o.validada_en
      }
    }))
  };
}

// Archivo .osm para abrir en JOSM: nodos nuevos (id negativo) con las etiquetas validadas.
export function aOSM(observaciones) {
  const nodos = confirmadas(observaciones).map((o, i) => {
    const tags = { ...o.etiquetas_finales, source: 'survey' };
    const lineas = Object.entries(tags).map(([k, v]) => `    <tag k="${escaparXML(k)}" v="${escaparXML(v)}"/>`);
    return `  <node id="-${i + 1}" lat="${o.lat.toFixed(7)}" lon="${o.lon.toFixed(7)}">\n${lineas.join('\n')}\n  </node>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<osm version="0.6" generator="Ogeo" upload="true">\n${nodos.join('\n')}\n</osm>\n`;
}

// CSV para análisis del piloto (diapositivas, hojas de cálculo).
export function aCSV(observaciones) {
  const filas = [
    ['id', 'fecha', 'reto', 'decision', 'lat', 'lon', 'modelo', 'ms_ia', 'confianza_ia', 'sugeridas', 'aceptadas', 'modificadas', 'eliminadas', 'agregadas', 'etiquetas_ia', 'etiquetas_finales', 'nota']
  ];
  for (const o of observaciones.filter((x) => x.estado === 'validada')) {
    const c = o.comparacion || {};
    const ia = (o.ia?.sugerencia?.etiquetas || []).map((e) => `${e.clave}=${e.valor}`).join('; ');
    const fin = Object.entries(o.etiquetas_finales || {}).map(([k, v]) => `${k}=${v}`).join('; ');
    filas.push([o.id, o.validada_en, o.reto_id, o.decision, o.lat, o.lon, o.ia?.modelo, o.ia?.ms, o.ia?.sugerencia?.confianza_global?.toFixed(2), c.sugeridas, c.aceptadas, c.modificadas, c.eliminadas, c.agregadas, ia, fin, o.nota]);
  }
  return filas.map((f) => f.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
}
