import { ScrollView, Pressable } from 'react-native';
import Text from '../../../components/ThemedText';
import { TYPE_FILTERS } from '../utils/buildSections';
import { createThemedStyles } from '../../../../shared/context/ThemeContext';
import {
  SPACING,
  BORDER_RADIUS,
  FONT_SIZES,
} from '../../../../shared/styles/global';

const FILTERS = [
  { key: TYPE_FILTERS.ALL, label: 'Todos' },
  { key: TYPE_FILTERS.EXPENSES, label: 'Gastos' },
  { key: TYPE_FILTERS.INCOME, label: 'Ingresos' },
  { key: TYPE_FILTERS.TRANSFERS, label: 'Transferencias' },
  { key: TYPE_FILTERS.ADJUSTMENTS, label: 'Ajustes' },
];

export default function TypeFilterChips({ filter, setFilter }) {
  const styles = useStyles();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.content}
    >
      {FILTERS.map(({ key, label }) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityState={{ selected: filter === key }}
          style={({ pressed }) => [
            styles.chip,
            filter === key && styles.chipActive,
            pressed && styles.pressed,
          ]}
          onPress={() => setFilter(key)}
        >
          <Text
            style={[styles.chipText, filter === key && styles.chipTextActive]}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  // Sin esto, el ScrollView horizontal ocupa también el alto de la lista
  scroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  content: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  chip: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.lg,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: FONT_SIZES.sm,
  },
  chipTextActive: {
    color: COLORS.onFill,
  },
  pressed: {
    opacity: 0.5,
  },
}));
