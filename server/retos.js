// Catálogo inicial de retos. Cada reto guía a la persona y le da contexto a la IA.
// Para agregar un reto nuevo basta con añadir un objeto a esta lista.

export const RETOS = [
  {
    id: 'comercios',
    titulo: 'Comercios de barrio',
    resumen: 'Panaderías, tiendas, droguerías, cafés y todo lo que da vida a la cuadra.',
    color: 'grass',
    meta: 10,
    instrucciones: [
      'Fotografía la fachada de frente, con el letrero visible.',
      'Si el horario está pegado en la puerta, inclúyelo.',
      'Evita que salgan rostros de personas.'
    ],
    etiquetas_guia: ['shop=*', 'amenity=*', 'name=*', 'opening_hours=*'],
    contexto_ia:
      'Comercios y servicios de barrio. Prioriza shop=* o amenity=* y name=* solo si el letrero es legible. ' +
      'En Latinoamérica: "tienda de barrio"/"miscelánea"/"abarrotes" suele ser shop=convenience; ' +
      '"droguería"/"farmacia" es amenity=pharmacy; "panadería" es shop=bakery; "papelería" es shop=stationery.'
  },
  {
    id: 'senales',
    titulo: 'Señales de tránsito',
    resumen: 'Pare, ceda el paso, límites de velocidad y señales que ordenan la calle.',
    color: 'sky',
    meta: 10,
    instrucciones: [
      'Fotografía la señal completa y un poco de su entorno.',
      'Párate cerca del poste para que la ubicación sea precisa.',
      'Una señal por foto.'
    ],
    etiquetas_guia: ['traffic_sign=*', 'highway=stop', 'highway=give_way', 'maxspeed=*'],
    contexto_ia:
      'Señalización vial. Usa traffic_sign=* con el código del país cuando lo reconozcas (CO para Colombia, MX para México), ' +
      'por ejemplo traffic_sign=CO:SR-01 para PARE. Si no estás seguro del código, sugiere highway=stop o highway=give_way ' +
      'y baja la confianza.'
  },
  {
    id: 'accesibilidad',
    titulo: 'Accesibilidad',
    resumen: 'Rampas, bordillos rebajados y accesos que hacen la ciudad para todas las personas.',
    color: 'coral',
    meta: 8,
    instrucciones: [
      'Fotografía la rampa o el acceso mostrando su pendiente.',
      'Si es la entrada de un lugar, que se vea el umbral o los escalones.',
      'Cuenta en la nota si hay obstáculos.'
    ],
    etiquetas_guia: ['kerb=lowered', 'kerb=raised', 'wheelchair=yes|limited|no', 'ramp=yes', 'tactile_paving=yes|no'],
    contexto_ia:
      'Accesibilidad peatonal. Para cruces sugiere kerb=lowered|raised|flush y tactile_paving=yes|no. ' +
      'Para entradas de lugares sugiere wheelchair=yes|limited|no y ramp=yes. Sé conservador con wheelchair=yes.'
  },
  {
    id: 'mobiliario',
    titulo: 'Mobiliario urbano',
    resumen: 'Bancas, canecas, bebederos, bicicleteros y paraderos.',
    color: 'sunshine',
    meta: 10,
    instrucciones: [
      'Fotografía el elemento completo.',
      'Si hay varios iguales seguidos, fotografía solo uno y menciónalo en la nota.',
      'Indica si está dañado.'
    ],
    etiquetas_guia: ['amenity=bench', 'amenity=waste_basket', 'amenity=drinking_water', 'amenity=bicycle_parking', 'highway=bus_stop'],
    contexto_ia:
      'Mobiliario urbano. Usa amenity=bench, amenity=waste_basket, amenity=drinking_water, amenity=bicycle_parking ' +
      'o highway=bus_stop. Agrega backrest=yes|no en bancas y material=* si es evidente.'
  }
];

export function buscarReto(id) {
  return RETOS.find((r) => r.id === id);
}
