import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Text from '../../../components/ThemedText';
import { THEMES } from '../../../../app/domain/theme';
import {
  createThemedStyles,
  useColors,
  useTheme,
} from '../../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../../shared/styles/global';

const OPTIONS = [
  { value: THEMES.SYSTEM, label: 'Como el móvil' },
  { value: THEMES.LIGHT, label: 'Claro' },
  { value: THEMES.DARK, label: 'Oscuro' },
];

export default function ThemeSelector() {
  const COLORS = useColors();
  const styles = useStyles();
  const { theme, chooseTheme } = useTheme();

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Apariencia">
      {OPTIONS.map(({ value, label }) => {
        const isChosen = theme === value;
        return (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={label}
            aria-checked={isChosen}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            onPress={() => chooseTheme(value)}
          >
            <Ionicons
              name={isChosen ? 'radio-button-on' : 'radio-button-off'}
              size={24}
              color={isChosen ? COLORS.accent : COLORS.textMuted}
              style={styles.icon}
            />
            <Text style={styles.text}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  pressed: {
    opacity: 0.5,
  },
  icon: {
    marginRight: SPACING.md,
  },
  text: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
  },
}));
