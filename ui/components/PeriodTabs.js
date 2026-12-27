import { View, Pressable } from 'react-native';
import Text from './ThemedText';
import { createThemedStyles } from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS, FONT_SIZES } from '../../shared/styles/global';

const PERIODS = [
  { key: 'DAY', label: 'd' },
  { key: 'WEEK', label: 'w' },
  { key: 'MONTH', label: 'm' },
  { key: 'YEAR', label: 'y' },
];

export default function PeriodTabs({ period, setPeriod }) {
  const styles = useStyles();
  return (
    <View style={styles.tabContainer}>
      {PERIODS.map(({ key, label }) => (
        <Pressable
          key={key}
          style={({ pressed }) => [
            styles.tab,
            period === key && styles.tabActive,
            pressed && styles.pressed,
          ]}
          onPress={() => setPeriod(key)}
        >
          <Text style={period === key ? styles.tabTextActive : styles.tabText}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  tabContainer: {
    flexDirection: 'row',
    marginVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
  },
  tab: {
    flex: 1,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: FONT_SIZES.sm,
  },
  tabTextActive: {
    color: COLORS.onFill,
    fontWeight: 'bold',
  },
  pressed: {
    opacity: 0.5,
  },
}));
