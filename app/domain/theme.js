// Las opciones de «Apariencia». `SYSTEM` es «Como el móvil».
export const THEMES = {
  SYSTEM: 'system',
  LIGHT: 'light',
  DARK: 'dark',
};

export const isTheme = (value) => Object.values(THEMES).includes(value);
