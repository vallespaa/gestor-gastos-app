import { View } from 'react-native';
import Text from '../../../components/ThemedText';
import TextInput from '../../../components/ThemedTextInput';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../../shared/styles/global';

export default function AccountNameInput({
  value,
  onChangeText,
  maxLength = 30,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const remainingChars = maxLength - (value?.length || 0);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Nombre de la cuenta</Text>
      <TextInput
        style={[
          styles.input,
          value && value.length > 0 && styles.inputWithText,
        ]}
        value={value}
        onChangeText={onChangeText}
        name="Nombre de la cuenta"
        placeholder="Ej: Cuenta corriente, Ahorros..."
        placeholderTextColor={COLORS.textMuted}
        maxLength={maxLength}
        autoCapitalize="words"
        returnKeyType="done"
      />
      <View style={styles.footer}>
        <Text style={styles.helperText}>
          Elige un nombre descriptivo para tu cuenta
        </Text>
        <Text
          style={[
            styles.charCounter,
            remainingChars < 5 && styles.charCounterWarning,
          ]}
        >
          {remainingChars}/{maxLength}
        </Text>
      </View>
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
  },
  inputWithText: {
    borderColor: COLORS.accent, // Cambia color cuando hay texto
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.xs,
  },
  helperText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    flex: 1,
  },
  charCounter: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
  },
  charCounterWarning: {
    color: COLORS.warning, // Color cuando quedan pocos caracteres
  },
}));
