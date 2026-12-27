import { View, Pressable } from 'react-native';
import Text from './ThemedText';
import { LOAD_STATUS } from '../../shared/context/useStoredList';
import { createThemedStyles } from '../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING, BORDER_RADIUS } from '../../shared/styles/global';

// Aviso para una pantalla cuyos datos no han cargado o no se han podido leer.
// `compact` lo pone en una fila, para donde falta altura.
export default function LoadNotice({
  load,
  compact = false,
  loadingText = 'Cargando…',
  errorText = 'No se han podido cargar los datos.',
}) {
  const styles = useStyles();
  if (load.status === LOAD_STATUS.READY) return null;

  if (load.status === LOAD_STATUS.LOADING) {
    return (
      <View style={[styles.container, compact && styles.compact]}>
        <Text style={[styles.text, compact && styles.compactText]}>
          {loadingText}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, compact && styles.compact]}>
      <Text style={[styles.text, compact && styles.compactText]}>
        {errorText}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Reintentar"
        onPress={load.retry}
      >
        <Text style={styles.buttonText}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    alignItems: 'center',
    padding: SPACING.md,
    gap: SPACING.md,
  },
  compact: {
    flexDirection: 'row',
    justifyContent: 'center',
  },
  compactText: {
    flexShrink: 1,
  },
  text: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  buttonText: {
    color: COLORS.onFill,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  pressed: {
    opacity: 0.7,
  },
}));
