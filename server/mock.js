// Modo demo: genera sugerencias plausibles sin llamar a ninguna IA.
// Sirve para probar el flujo completo sin claves. Introduce errores a propósito
// (como haría una IA real) para que la validación humana tenga sentido.

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)];

const POOL = {
  comercios: [
    { claves: ['panader', 'pan '], elemento: 'Panadería de barrio', texto: 'PANADERÍA LA ESPIGA', categoria: 'Comercio', sub: 'Alimentos',
      etiquetas: [['shop', 'bakery', 0.91, 'Letrero dice "Panadería" y se ven vitrinas con pan'], ['name', 'Panadería La Espiga', 0.82, 'Texto legible en el letrero principal']] },
    { claves: ['tienda', 'miscel', 'abarrot'], elemento: 'Tienda de barrio', texto: 'MISCELÁNEA DON JOSÉ', categoria: 'Comercio', sub: 'Tienda',
      etiquetas: [['shop', 'convenience', 0.78, 'Fachada con productos variados y letrero de miscelánea'], ['name', 'Miscelánea Don José', 0.74, 'Letrero legible sobre la puerta']] },
    { claves: ['drog', 'farmac'], elemento: 'Droguería', texto: 'DROGUERÍA SAN RAFAEL', categoria: 'Salud', sub: 'Farmacia',
      etiquetas: [['amenity', 'pharmacy', 0.88, 'Cruz verde y la palabra "Droguería"'], ['name', 'Droguería San Rafael', 0.8, 'Texto del letrero'], ['healthcare', 'pharmacy', 0.7, 'Complemento usual de amenity=pharmacy']] },
    { claves: ['café', 'cafe', 'tinto'], elemento: 'Cafetería', texto: 'CAFÉ DEL CENTRO', categoria: 'Comida y bebida', sub: 'Café',
      etiquetas: [['amenity', 'cafe', 0.86, 'Mesas, máquina de café visible'], ['name', 'Café del Centro', 0.77, 'Letrero sobre la entrada'], ['cuisine', 'coffee_shop', 0.55, 'Por el tipo de local']] },
    // Error típico de la IA: confunde una panadería con una tienda
    { claves: [], elemento: 'Local comercial con vitrina', texto: 'PAN Y TINTO', categoria: 'Comercio', sub: 'Alimentos',
      etiquetas: [['shop', 'convenience', 0.52, 'Vitrina con productos; el giro no es del todo claro'], ['name', 'Pan y Tinto', 0.69, 'Texto del letrero']] }
  ],
  senales: [
    { claves: ['pare', 'stop'], elemento: 'Señal de PARE', texto: 'PARE', categoria: 'Señalización', sub: 'Reglamentaria',
      etiquetas: [['highway', 'stop', 0.9, 'Señal octogonal roja con la palabra PARE'], ['traffic_sign', 'CO:SR-01', 0.72, 'Código colombiano de PARE']] },
    { claves: ['ceda'], elemento: 'Señal de ceda el paso', texto: 'CEDA EL PASO', categoria: 'Señalización', sub: 'Reglamentaria',
      etiquetas: [['highway', 'give_way', 0.85, 'Triángulo invertido de borde rojo'], ['traffic_sign', 'CO:SR-02', 0.64, 'Código colombiano de ceda el paso']] },
    { claves: ['velocidad', 'km'], elemento: 'Límite de velocidad', texto: '30', categoria: 'Señalización', sub: 'Reglamentaria',
      etiquetas: [['traffic_sign', 'maxspeed', 0.74, 'Círculo rojo con número'], ['maxspeed', '30', 0.81, 'Número 30 visible en la señal']] },
    { claves: [], elemento: 'Señal vertical', texto: '', categoria: 'Señalización', sub: 'Informativa',
      etiquetas: [['traffic_sign', 'yes', 0.45, 'Se ve una señal pero el contenido no es claro']] }
  ],
  accesibilidad: [
    { claves: ['rampa', 'bordillo', 'anden', 'andén'], elemento: 'Bordillo rebajado en cruce', texto: '', categoria: 'Accesibilidad', sub: 'Cruce peatonal',
      etiquetas: [['kerb', 'lowered', 0.83, 'El andén baja al nivel de la calzada'], ['tactile_paving', 'no', 0.61, 'No se ve piso podotáctil']] },
    { claves: ['entrada', 'escal', 'puerta'], elemento: 'Entrada con escalón', texto: '', categoria: 'Accesibilidad', sub: 'Acceso a edificio',
      etiquetas: [['wheelchair', 'limited', 0.58, 'Hay un escalón bajo en la entrada'], ['ramp', 'no', 0.5, 'No se observa rampa']] },
    { claves: [], elemento: 'Rampa peatonal', texto: '', categoria: 'Accesibilidad', sub: 'Rampa',
      etiquetas: [['kerb', 'lowered', 0.72, 'Se ve rampa en la esquina'], ['tactile_paving', 'yes', 0.48, 'Posible franja texturizada']] }
  ],
  mobiliario: [
    { claves: ['banca', 'banco'], elemento: 'Banca pública', texto: '', categoria: 'Mobiliario urbano', sub: 'Descanso',
      etiquetas: [['amenity', 'bench', 0.93, 'Banca visible en el andén'], ['backrest', 'yes', 0.7, 'Tiene espaldar'], ['material', 'concrete', 0.55, 'Apariencia de concreto']] },
    { claves: ['caneca', 'basura'], elemento: 'Caneca de basura', texto: '', categoria: 'Mobiliario urbano', sub: 'Residuos',
      etiquetas: [['amenity', 'waste_basket', 0.9, 'Recipiente de basura sobre poste']] },
    { claves: ['bici', 'cicla'], elemento: 'Bicicletero', texto: '', categoria: 'Mobiliario urbano', sub: 'Movilidad',
      etiquetas: [['amenity', 'bicycle_parking', 0.88, 'Estructura metálica para bicicletas'], ['bicycle_parking', 'stands', 0.66, 'Forma de U invertida'], ['capacity', '6', 0.4, 'Conteo aproximado de espacios']] },
    { claves: ['paradero', 'bus'], elemento: 'Paradero de bus', texto: 'PARADERO', categoria: 'Transporte', sub: 'Parada',
      etiquetas: [['highway', 'bus_stop', 0.86, 'Señal de paradero'], ['shelter', 'yes', 0.73, 'Tiene techo'], ['bench', 'yes', 0.6, 'Se ve una banca']] }
  ]
};

export async function sugerenciaDemo({ reto, nota = '' }) {
  await esperar(900 + Math.random() * 900);
  const pool = POOL[reto.id] || POOL.comercios;
  const texto = nota.toLowerCase();
  const coincide = pool.find((p) => p.claves.some((c) => texto.includes(c)));
  const base = coincide || azar(pool);
  const confs = base.etiquetas.map((e) => e[2]);
  return {
    es_mapeable: true,
    elemento: base.elemento,
    texto_detectado: base.texto,
    categoria: base.categoria,
    subcategoria: base.sub,
    etiquetas: base.etiquetas.map(([clave, valor, confianza, evidencia]) => ({ clave, valor, confianza, evidencia })),
    confianza_global: confs.reduce((a, b) => a + b, 0) / confs.length,
    advertencias: ['Modo demo: esta sugerencia es simulada, no analizó tu foto.']
  };
}
