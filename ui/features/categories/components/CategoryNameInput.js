import { View } from 'react-native';
import Text from '../../../components/ThemedText';
import TextInput from '../../../components/ThemedTextInput';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

export default function CategoryNameInput({
  value,
  onChangeText,
  maxLength = 20,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <View>
      <TextInput
        style={styles.textInput}
        value={value}
        onChangeText={onChangeText}
        name="Nombre de la categoría"
        placeholder="Ingresa el nombre de la categoría"
        placeholderTextColor={COLORS.textMuted}
        maxLength={maxLength}
      />
      <Text style={styles.charCount}>
        {value.length}/{maxLength}
      </Text>
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  textInput: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  charCount: {
    textAlign: 'right',
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
}));
