import { DarkTheme, DefaultTheme } from '@react-navigation/native';

// Los colores que pone React Navigation si nadie los dice: cabeceras, menú
// lateral y el fondo entre dos pantallas. En claro valen los suyos.
export const getNavigationTheme = (COLORS, isDark) =>
  isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: COLORS.accent,
          background: COLORS.background,
          card: COLORS.background,
          text: COLORS.text,
          border: COLORS.border,
          notification: COLORS.danger,
        },
      }
    : DefaultTheme;
