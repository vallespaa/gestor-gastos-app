import {
  CATEGORY_COLOR_NAMES,
  CATEGORY_COLORS,
  CATEGORY_ICON_NAMES,
  CATEGORY_ICONS,
} from '../shared/constants/constants';

// As agreed in issue #37, in the order of the app.
const COLORS = [
  'Rojo',
  'Naranja',
  'Amarillo',
  'Verde lima',
  'Verde',
  'Verde menta',
  'Cian',
  'Azul claro',
  'Azul',
  'Violeta',
  'Magenta',
  'Rosa',
];
const ICONS = [
  'Carrito',
  'Cubiertos',
  'Taza',
  'Casa',
  'Fuego',
  'Gota',
  'Rayo',
  'Wifi',
  'Coche',
  'Autobús',
  'Tren',
  'Bicicleta',
  'Maletín',
  'Estudios',
  'Portátil',
  'Libro',
  'Pulso',
  'Botiquín',
  'Corazón',
  'Cara feliz',
  'Tijeras',
  'Mando de juegos',
  'Música',
  'Película',
  'Cerveza',
  'Copa',
  'Regalo',
  'Cámara',
  'Avión',
  'Billetes',
  'Cartera',
  'Tarjeta',
  'Flecha que baja',
  'Flecha que sube',
  'Puntos',
  'Engranaje',
];

it.each([
  ['color', CATEGORY_COLORS, CATEGORY_COLOR_NAMES, COLORS],
  ['icon', CATEGORY_ICONS, CATEGORY_ICON_NAMES, ICONS],
])('every category %s has its own name', (_, values, names, expected) => {
  // One without a name is seen here
  expect(Object.keys(names)).toEqual(values);
  expect(values.map((value) => names[value])).toEqual(expected);
  expect(new Set(expected).size).toBe(values.length);
});
