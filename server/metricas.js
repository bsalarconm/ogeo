// Comparación entre lo que sugirió la IA y lo que validó la persona.
// Estas cifras son el corazón del piloto: cuánto acierta la IA y cuánto corrige la gente.

import { RETOS } from './retos.js';

export const PUNTOS = { aceptada: 10, corregida: 15, descartada: 3 };

export const NIVELES = [
  { desde: 0, nombre: 'Curiosa/o del barrio' },
  { desde: 50, nombre: 'Observador/a' },
  { desde: 150, nombre: 'Cartógrafa/o de cuadra' },
  { desde: 300, nombre: 'Guardián/a del mapa' }
];

export function compararEtiquetas(sugeridas, finales) {
  const mapaSug = Object.fromEntries(sugeridas.map((e) => [e.clave, e.valor]));
  let aceptadas = 0;
  let modificadas = 0;
  let eliminadas = 0;
  for (const [k, v] of Object.entries(mapaSug)) {
    if (!(k in finales)) eliminadas++;
    else if (finales[k] === v) aceptadas++;
    else modificadas++;
  }
  const agregadas = Object.keys(finales).filter((k) => !(k in mapaSug)).length;
  return { sugeridas: sugeridas.length, aceptadas, modificadas, eliminadas, agregadas };
}

export function clasificar(descartada, comparacion) {
  if (descartada) return 'descartada';
  const { sugeridas, aceptadas, agregadas } = comparacion;
  return aceptadas === sugeridas && agregadas === 0 ? 'aceptada' : 'corregida';
}

export function nivelPara(puntos) {
  let actual = NIVELES[0];
  let siguiente = null;
  for (const n of NIVELES) {
    if (puntos >= n.desde) actual = n;
    else {
      siguiente = n;
      break;
    }
  }
  return { actual: actual.nombre, siguiente: siguiente?.nombre || null, faltan: siguiente ? siguiente.desde - puntos : 0, desde: actual.desde, hasta: siguiente?.desde ?? null };
}

export function calcularMetricas(observaciones) {
  const validadas = observaciones.filter((o) => o.estado === 'validada');
  const conteo = { aceptada: 0, corregida: 0, descartada: 0 };
  const tags = { sugeridas: 0, aceptadas: 0, modificadas: 0, eliminadas: 0, agregadas: 0 };
  let puntos = 0;
  let msTotal = 0;
  const porReto = Object.fromEntries(
    RETOS.map((r) => [r.id, { id: r.id, titulo: r.titulo, meta: r.meta, color: r.color, total: 0, aceptada: 0, corregida: 0, descartada: 0 }])
  );

  for (const o of validadas) {
    conteo[o.decision]++;
    puntos += o.puntos || 0;
    msTotal += o.ia?.ms || 0;
    const pr = porReto[o.reto_id];
    if (pr) {
      pr[o.decision]++;
      if (o.decision !== 'descartada') pr.total++;
    }
    if (o.decision !== 'descartada' && o.comparacion) {
      for (const k of Object.keys(tags)) tags[k] += o.comparacion[k] || 0;
    }
  }

  const confirmadas = conteo.aceptada + conteo.corregida;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);

  return {
    total_validadas: validadas.length,
    aportes: confirmadas,
    conteo,
    puntos,
    nivel: nivelPara(puntos),
    precision_etiquetas: pct(tags.aceptadas, tags.sugeridas),
    aceptadas_sin_cambios: pct(conteo.aceptada, confirmadas),
    requirieron_correccion: pct(conteo.corregida, confirmadas),
    descartadas: pct(conteo.descartada, validadas.length),
    etiquetas: tags,
    tiempo_ia_promedio_ms: validadas.length ? Math.round(msTotal / validadas.length) : null,
    por_reto: Object.values(porReto)
  };
}
