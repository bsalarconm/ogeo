// Cargador mínimo de .env (sin dependencias).
// No sobreescribe variables que ya existan en el entorno (útil en Render).
import fs from 'node:fs';
import path from 'node:path';

export function cargarEnv(raiz) {
  const archivo = path.join(raiz, '.env');
  if (!fs.existsSync(archivo)) return;
  const lineas = fs.readFileSync(archivo, 'utf8').split(/\r?\n/);
  for (const linea of lineas) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) continue;
    const i = limpia.indexOf('=');
    if (i === -1) continue;
    const clave = limpia.slice(0, i).trim();
    let valor = limpia.slice(i + 1).trim();
    if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (process.env[clave] === undefined) process.env[clave] = valor;
  }
}
