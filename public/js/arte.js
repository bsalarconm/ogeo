// Ilustraciones e íconos de Ogeo: estilo "papel recortado" (formas planas,
// contorno de tinta, colores de DESIGN.md). Todo es SVG en línea, sin imágenes externas.

const T = '#2c2e2a'; // tinta
const C = { grass: '#8ed462', sky: '#2ba0ff', coral: '#ff705d', sun: '#f5e211', plum: '#9b7bf0', skin: '#f2b48a', cream: '#f5f1e4', sand: '#e0dbce', white: '#ffffff' };

export const marca = `
<svg class="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
  <rect x="1" y="1" width="34" height="34" rx="11" fill="${C.grass}" stroke="${T}" stroke-width="1.5"/>
  <path d="M18 29 C12 22 10.5 19 10.5 15.5 a7.5 7.5 0 0 1 15 0 C25.5 19 24 22 18 29Z" fill="${C.white}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="18" cy="15.5" r="3" fill="${T}"/>
</svg>`;

export const escenaInicio = `
<svg viewBox="0 0 360 236" role="img" aria-label="Una persona fotografía una panadería y la app sugiere la etiqueta shop=bakery">
  <rect x="0" y="205" width="360" height="31" fill="${C.sand}"/>
  <line x1="0" y1="205" x2="360" y2="205" stroke="${T}" stroke-width="3"/>
  <circle cx="300" cy="40" r="20" fill="${C.sun}" stroke="${T}" stroke-width="3"/>

  <!-- panadería -->
  <rect x="30" y="80" width="150" height="125" rx="6" fill="${C.white}" stroke="${T}" stroke-width="3"/>
  <rect x="42" y="90" width="126" height="26" rx="6" fill="${C.sun}" stroke="${T}" stroke-width="2.5"/>
  <text x="105" y="108" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="700" letter-spacing="1.5" fill="${T}">PANADERÍA</text>
  <path d="M30 124 H180 V140 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 a7.5 7.5 0 0 1 -15 0 Z" fill="${C.coral}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <g fill="${C.white}"><rect x="45" y="127" width="15" height="11"/><rect x="75" y="127" width="15" height="11"/><rect x="105" y="127" width="15" height="11"/><rect x="135" y="127" width="15" height="11"/></g>
  <rect x="42" y="156" width="70" height="38" rx="5" fill="${C.sky}" stroke="${T}" stroke-width="3"/>
  <ellipse cx="62" cy="182" rx="11" ry="6" fill="${C.sun}" stroke="${T}" stroke-width="2"/>
  <ellipse cx="89" cy="183" rx="11" ry="6" fill="${C.sun}" stroke="${T}" stroke-width="2"/>
  <rect x="124" y="152" width="42" height="53" rx="4" fill="${T}"/>
  <circle cx="157" cy="180" r="3" fill="${C.white}"/>

  <!-- árbol -->
  <rect x="228" y="140" width="10" height="65" fill="${T}"/>
  <circle cx="210" cy="136" r="18" fill="${C.grass}" stroke="${T}" stroke-width="3"/>
  <circle cx="256" cy="138" r="18" fill="${C.grass}" stroke="${T}" stroke-width="3"/>
  <circle cx="233" cy="118" r="30" fill="${C.grass}" stroke="${T}" stroke-width="3"/>

  <!-- señal PARE -->
  <rect x="300" y="112" width="6" height="93" fill="${T}"/>
  <polygon points="312.2,77.8 325.2,90.8 325.2,109.2 312.2,122.2 293.8,122.2 280.8,109.2 280.8,90.8 293.8,77.8" fill="${C.coral}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <text x="303" y="104" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="700" fill="${C.white}">PARE</text>

  <!-- persona con celular -->
  <rect x="252" y="178" width="8" height="27" rx="3" fill="${T}"/>
  <rect x="266" y="178" width="8" height="27" rx="3" fill="${T}"/>
  <line x1="277" y1="152" x2="286" y2="178" stroke="${T}" stroke-width="11" stroke-linecap="round"/>
  <line x1="277" y1="152" x2="286" y2="178" stroke="${C.plum}" stroke-width="5" stroke-linecap="round"/>
  <path d="M244 184 Q243 140 263 138 Q282 140 282 184 Z" fill="${C.plum}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="263" cy="122" r="14" fill="${C.skin}" stroke="${T}" stroke-width="3"/>
  <path d="M249 121 Q249 105 264 106 Q279 107 277 123 Q270 113 249 121 Z" fill="${T}"/>
  <line x1="250" y1="150" x2="228" y2="130" stroke="${T}" stroke-width="11" stroke-linecap="round"/>
  <line x1="250" y1="150" x2="228" y2="130" stroke="${C.plum}" stroke-width="5" stroke-linecap="round"/>
  <g transform="rotate(-18 222 124)">
    <rect x="213" y="109" width="18" height="30" rx="4" fill="${T}"/>
    <rect x="216" y="113" width="12" height="20" rx="2" fill="${C.grass}"/>
  </g>

  <!-- sugerencia de la IA -->
  <path d="M214 110 Q196 70 168 56" fill="none" stroke="${T}" stroke-width="2" stroke-dasharray="4 5" stroke-linecap="round"/>
  <path d="M150 72 C138 58 136 52 136 46 a14 14 0 0 1 28 0 c0 6 -2 12 -14 26 Z" fill="${C.grass}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="150" cy="46" r="5" fill="${C.white}" stroke="${T}" stroke-width="2"/>
  <rect x="14" y="20" width="112" height="32" rx="16" fill="${C.white}" stroke="${T}" stroke-width="2.5"/>
  <text x="70" y="41" text-anchor="middle" font-family="Inter, sans-serif" font-size="13.5" font-weight="600" fill="${T}">shop=bakery</text>
  <path d="M186 18 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" fill="${C.sun}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>
</svg>`;

export const glifos = {
  comercios: `
<svg class="reto-glyph" viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="27" fill="${C.cream}"/>
  <rect x="14" y="24" width="28" height="20" rx="2" fill="${C.white}" stroke="${T}" stroke-width="2"/>
  <path d="M12 16 H44 V23 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 Z" fill="${C.grass}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>
  <rect x="30" y="32" width="8" height="12" fill="${T}"/>
  <rect x="18" y="30" width="8" height="7" fill="${C.sky}" stroke="${T}" stroke-width="1.5"/>
</svg>`,
  senales: `
<svg class="reto-glyph" viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="27" fill="${C.cream}"/>
  <rect x="26.5" y="28" width="3" height="18" fill="${T}"/>
  <circle cx="28" cy="22" r="12" fill="${C.sky}" stroke="${T}" stroke-width="2"/>
  <path d="M21 22 H33 M29 17.5 L33.5 22 L29 26.5" fill="none" stroke="${C.white}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  accesibilidad: `
<svg class="reto-glyph" viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="27" fill="${C.cream}"/>
  <path d="M9 42 H47 V26 Z" fill="${C.coral}" stroke="${T}" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="22" cy="28" r="6" fill="${C.white}" stroke="${T}" stroke-width="2"/>
  <circle cx="22" cy="28" r="1.8" fill="${T}"/>
</svg>`,
  mobiliario: `
<svg class="reto-glyph" viewBox="0 0 56 56" aria-hidden="true">
  <circle cx="28" cy="28" r="27" fill="${C.cream}"/>
  <line x1="17" y1="33" x2="17" y2="43" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
  <line x1="39" y1="33" x2="39" y2="43" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
  <rect x="12" y="17" width="32" height="7" rx="2" fill="${C.sun}" stroke="${T}" stroke-width="2"/>
  <rect x="12" y="28" width="32" height="7" rx="2" fill="${C.sun}" stroke="${T}" stroke-width="2"/>
</svg>`
};

export const camara = `
<svg class="cam-art" viewBox="0 0 132 100" aria-hidden="true">
  <rect x="40" y="10" width="40" height="20" rx="7" fill="${C.white}" stroke="${T}" stroke-width="3"/>
  <rect x="8" y="22" width="116" height="72" rx="20" fill="${C.white}" stroke="${T}" stroke-width="3"/>
  <circle cx="66" cy="58" r="23" fill="${C.sky}" stroke="${T}" stroke-width="3"/>
  <circle cx="66" cy="58" r="9" fill="${T}"/>
  <circle cx="71" cy="53" r="3" fill="${C.white}"/>
  <rect x="96" y="34" width="16" height="9" rx="4.5" fill="${C.sun}" stroke="${T}" stroke-width="2"/>
  <circle cx="24" cy="38" r="5" fill="${C.grass}" stroke="${T}" stroke-width="2"/>
</svg>`;

export const pensando = `
<svg class="thinking-art" viewBox="0 0 180 150" aria-hidden="true">
  <rect x="50" y="4" width="80" height="142" rx="18" fill="${T}"/>
  <rect x="58" y="16" width="64" height="110" rx="9" fill="${C.sky}"/>
  <rect x="68" y="70" width="44" height="56" fill="${C.white}"/>
  <path d="M66 62 H114 V70 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 a4 4 0 0 1 -8 0 Z" fill="${C.coral}"/>
  <rect x="94" y="96" width="12" height="30" fill="${T}"/>
  <g class="scan"><rect x="58" y="26" width="64" height="5" rx="2.5" fill="${C.grass}"/></g>
  <rect x="2" y="34" width="56" height="26" rx="13" fill="${C.white}" stroke="${T}" stroke-width="2.5"/>
  <text x="30" y="51" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${T}">shop=?</text>
  <rect x="122" y="88" width="56" height="26" rx="13" fill="${C.white}" stroke="${T}" stroke-width="2.5"/>
  <text x="150" y="105" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${T}">name=?</text>
</svg>`;

export const celebracion = `
<svg class="burst" viewBox="0 0 220 150" aria-hidden="true">
  <circle cx="40" cy="44" r="12" fill="${C.coral}" stroke="${T}" stroke-width="2.5"/>
  <path d="M172 30 l14 24 h-28 Z" fill="${C.sky}" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="166" y="98" width="20" height="20" rx="3" transform="rotate(20 176 108)" fill="${C.plum}" stroke="${T}" stroke-width="2.5"/>
  <path d="M38 102 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 Z" fill="${C.sun}" stroke="${T}" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M110 140 C86 112 80 100 80 86 a30 30 0 0 1 60 0 c0 14 -6 26 -30 54 Z" fill="${C.grass}" stroke="${T}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M97 86 l9 9 18 -18" fill="none" stroke="${T}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export const vacio = `
<svg viewBox="0 0 160 120" aria-hidden="true">
  <polygon points="14,34 58,22 102,34 146,22 146,104 102,116 58,104 14,116" fill="${C.white}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="58,22 102,34 102,116 58,104" fill="${C.sand}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M30 70 Q60 50 80 76 T130 64" fill="none" stroke="${T}" stroke-width="2" stroke-dasharray="4 5"/>
  <path d="M120 60 C110 48 108 43 108 38 a12 12 0 0 1 24 0 c0 5 -2 10 -12 22 Z" fill="${C.coral}" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="120" cy="38" r="4" fill="${C.white}"/>
</svg>`;

// Íconos de interfaz (trazo de tinta)
const icono = (d, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const ic = {
  camara: icono('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  check: icono('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="2.6"'),
  x: icono('<path d="M6 6l12 12M18 6L6 18"/>', 'stroke-width="2.4"'),
  mas: icono('<path d="M12 5v14M5 12h14"/>'),
  atras: icono('<path d="M15 5l-7 7 7 7"/>'),
  pin: icono('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  alerta: icono('<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.01"/>'),
  retos: icono('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
  aportes: icono('<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>'),
  descargar: icono('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>')
};
