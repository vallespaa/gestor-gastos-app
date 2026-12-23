import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LOAD_STATUS } from '../../shared/context/useStoredList';
import {
  COLORS,
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../shared/styles/global';

// Aviso para una pantalla cuyos datos no han cargado o no se han podido leer.
export default function LoadNotice({
  load,
  loadingText = 'Cargando…',
  errorText = 'No se han podido cargar los datos.',
}) {
  if (load.status === LOAD_STATUS.READY) return null;

  if (load.status === LOAD_STATUS.LOADING) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>{loadingText}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{errorText}</Text>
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

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: SPACING.md,
    gap: SPACING.md,
  },
  text: {
    fontSize: FONT_SIZES.md,
    color: COLORS.gray,
    textAlign: 'center',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  pressed: {
    opacity: 0.7,
  },
});
