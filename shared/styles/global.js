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
  detailOverlay: '#000000', // igual, con la opacidad de react-native-modal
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
  pickerArrow: '#666666',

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
  // Iconos sobre el color de una categoría: ver shared/styles/category.js
  onCategory: '#FFFFFF',
  onBrightCategory: '#FFFFFF',
  categoryBorder: null, // sin borde
};

// Los mismos nombres. Lo que se abre encima es algo más claro que la pantalla.
const DARK_COLORS = {
  // Fondos
  background: '#121212',
  surface: '#1E1E1E',
  card: '#2C2C2E',
  keypad: '#1A1A1C',
  overlay: 'rgba(0,0,0,0.6)',
  calendarOverlay: '#000000',
  detailOverlay: '#000000',
  shadow: '#000000',

  // Textos e iconos sobre esos fondos
  text: '#ECECEC',
  plainText: '#ECECEC',
  textMuted: '#A9AFBA',
  accent: '#60A5FA',
  success: '#4ADE80',
  error: '#F98080',
  warning: '#FBBF24',

  // Campos cuyo estilo no los dice
  inputText: '#ECECEC',
  placeholder: '#A9AFBA',
  pickerArrow: '#A9AFBA',

  // Bordes
  border: '#7D8490',
  borderStrong: '#7D8490',

  // Rellenos, y lo que va encima
  primary: '#2563EB',
  danger: '#DC2626',
  deleteButton: '#DC2626',
  neutral: '#6B7280',
  barTrack: '#48484A',
  onFill: '#FFFFFF',
  onCategory: '#FFFFFF',
  onBrightCategory: '#1A1A1A',
  categoryBorder: '#A9AFBA',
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

export { LIGHT_COLORS, DARK_COLORS, FONT_SIZES, SPACING, BORDER_RADIUS };
