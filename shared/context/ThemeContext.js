import { createContext, useContext } from 'react';
import { StyleSheet } from 'react-native';
import { LIGHT_COLORS } from '../styles/global';

// Los colores del tema que se está viendo. Sin proveedor, los del claro.
export const ThemeContext = createContext(LIGHT_COLORS);

export const useColors = () => useContext(ThemeContext);

// Como `StyleSheet.create`, para estilos con colores: devuelve un hook que da
// los del tema que se está viendo. Se crean una vez por tema, no al pintar.
export const createThemedStyles = (makeStyles) => {
  const stylesByTheme = new Map();

  return () => {
    const colors = useColors();
    if (!stylesByTheme.has(colors)) {
      stylesByTheme.set(colors, StyleSheet.create(makeStyles(colors)));
    }
    return stylesByTheme.get(colors);
  };
};
