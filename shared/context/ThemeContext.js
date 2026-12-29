import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  Appearance,
  Platform,
  StatusBar,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import ThemeAsyncStorageRepository from '../../app/data/theme/ThemeAsyncStorageRepository';
import { getTheme } from '../../app/application/getTheme';
import { updateTheme } from '../../app/application/updateTheme';
import { THEMES } from '../../app/domain/theme';
import { DARK_COLORS, LIGHT_COLORS } from '../styles/global';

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

// La opción elegida y si lo que se ve es oscuro. Aparte de los colores, que son
// lo único que necesitan casi todos los componentes.
const ThemeChoiceContext = createContext({
  theme: THEMES.SYSTEM,
  isDark: false,
  chooseTheme: () => {},
});

export const useTheme = () => useContext(ThemeChoiceContext);

const repository = new ThemeAsyncStorageRepository();

// Si la opción tarda más en leerse, la app abre siguiendo al móvil.
const MAX_WAIT = 1000;

// Para lo que no pinta la app: avisos del sistema, listas y teclado.
const applyToSystem = (theme) => {
  if (Platform.OS === 'web') {
    document.documentElement.style.colorScheme =
      theme === THEMES.SYSTEM ? 'light dark' : theme;
    return;
  }
  Appearance.setColorScheme(theme === THEMES.SYSTEM ? 'unspecified' : theme);
};

// Guarda de una en una, para que la última elegida sea la que queda aunque la
// anterior tarde más. Las que ya no son la última ni se escriben.
const useSaveLatest = () => {
  const latest = useRef(null);
  const queue = useRef(Promise.resolve());

  return (theme) => {
    const choice = { theme };
    latest.current = choice;
    queue.current = queue.current.then(async () => {
      if (latest.current !== choice) return;
      try {
        await updateTheme(repository, theme);
      } catch {
        // Si ya hay otra elegida, el aviso hablaría de una que no se ve
        if (latest.current !== choice) return;
        Alert.alert(
          'Atención',
          'No se ha podido guardar el tema. Se verá así hasta que cierres la app.',
        );
      }
    });
  };
};

export function ThemeProvider({ children }) {
  // null mientras no se sabe: pintar antes enseñaría el otro tema un momento
  const [theme, setTheme] = useState(null);
  const hasChosen = useRef(false);
  const saveLatest = useSaveLatest();
  const phoneScheme = useColorScheme();

  useEffect(() => {
    const show = (next) => {
      if (hasChosen.current) return;
      applyToSystem(next);
      setTheme(next);
    };
    const timer = setTimeout(() => show(THEMES.SYSTEM), MAX_WAIT);
    getTheme(repository).then((stored) => {
      clearTimeout(timer);
      show(stored);
    });
    return () => clearTimeout(timer);
  }, []);

  const shown = theme === THEMES.SYSTEM ? phoneScheme : theme;
  const isDark = shown === THEMES.DARK;

  const choice = useMemo(
    () => ({
      theme,
      isDark,
      chooseTheme: (next) => {
        hasChosen.current = true;
        applyToSystem(next);
        setTheme(next);
        saveLatest(next);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- saveLatest solo usa refs
    [theme, isDark],
  );

  if (theme === null) return null;

  return (
    <ThemeChoiceContext.Provider value={choice}>
      <ThemeContext.Provider value={isDark ? DARK_COLORS : LIGHT_COLORS}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        {children}
      </ThemeContext.Provider>
    </ThemeChoiceContext.Provider>
  );
}
