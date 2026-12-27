// Un nombre por uso, no por color: dos usos que hoy coinciden pueden necesitar
// colores distintos en otro tema.
const LIGHT_COLORS = {
  // Fondos
  background: '#FFFFFF', // pantallas, y campos y botones sin relleno
  surface: '#FFFFFF', // ventanas que se abren encima
  card: '#E5E7EB', // tarjetas, teclas y filas elegidas
  keypad: 'hsl(220, 13%, 95%)',
  overlay: 'rgba(0,0,0,0.4)', // lo que queda detrás de una ventana
  calendarOverlay: '#1A1A1A', // igual, con su propia opacidad
  shadow: '#000000',

  // Textos e iconos sobre esos fondos
  text: '#1A1A1A',
  plainText: '#000000', // textos cuyo estilo no dice el color
  textMuted: '#6B7280', // secundarios y de ayuda
  accent: '#3B82F6', // azul para textos y bordes
  success: '#16A34A',
  error: '#DC2626',
  warning: '#B45309', // quedan pocas letras

  // Campos cuyo estilo no los dice: los que ponía Android
  inputText: 'rgba(0,0,0,0.87)',
  placeholder: 'rgba(0,0,0,0.54)',

  // Bordes
  border: '#E5E7EB',
  borderStrong: '#6B7280',

  // Rellenos, y lo que va encima
  primary: '#3B82F6',
  danger: '#DC2626',
  deleteButton: '#F44336',
  neutral: '#6B7280', // cancelar, icono elegido y sin categoría
  barTrack: '#6B7280',
  onFill: '#FFFFFF',
  onCategory: '#FFFFFF', // iconos sobre el color de una categoría
};

const FONT_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
};

const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

const BORDER_RADIUS = {
  sm: 4,
  md: 8,
  lg: 16,
  xl: 32,
};

export { LIGHT_COLORS, FONT_SIZES, SPACING, BORDER_RADIUS };
