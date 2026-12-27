import { useCallback } from 'react';
import { View } from 'react-native';
import Text from '../../../components/ThemedText';
import TextInput from '../../../components/ThemedTextInput';
import LoadNotice from '../../../components/LoadNotice';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../../shared/styles/global';

// `value` es el texto tal como se ha escrito: se lee al guardar, porque a medio
// escribir no se sabe si un punto separa miles o decimales. Es null, y no se
// puede editar, mientras no se conoce el balance real.
export default function BalanceInput({ value, onChangeText, isEditing, load }) {
  const COLORS = useColors();
  const styles = useStyles();
  const isAvailable = value !== null;

  // Si está vacío al perder el foco, establecer como 0. Un 0 sin tocar no está
  // vacío: avisar de él contaría como un cambio del usuario.
  const handleBlur = useCallback(() => {
    if (value === '') {
      onChangeText('0');
    }
  }, [value, onChangeText]);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        Balance {isEditing ? 'actual' : 'inicial'}
      </Text>
      <View style={styles.inputContainer}>
        <Text style={styles.currencySymbol}>€</Text>
        <TextInput
          style={styles.input}
          accessibilityLabel="Balance"
          editable={isAvailable}
          value={value ?? ''}
          onChangeText={onChangeText}
          onBlur={handleBlur}
          keyboardType="numeric"
          placeholder={isAvailable ? '0.00' : '—'}
          placeholderTextColor={COLORS.textMuted}
        />
      </View>
      {isAvailable ? (
        <Text style={styles.helperText}>
          {isEditing
            ? 'Actualiza el balance actual de tu cuenta'
            : 'Ingresa el balance inicial (opcional)'}
        </Text>
      ) : (
        <LoadNotice
          load={load}
          loadingText="Cargando el balance…"
          errorText="No se ha podido cargar el balance, así que no se puede editar."
        />
      )}
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    marginTop: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: SPACING.sm,
  },
  currencySymbol: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
    marginRight: SPACING.xs,
  },
  input: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    paddingVertical: SPACING.sm,
  },
  helperText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
}));
