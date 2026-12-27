import { Pressable, View } from 'react-native';
import Text from '../../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { nameTransaction } from '../utils/movementNames';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  getCategoryBorder,
  getOnCategoryColor,
} from '../../../../shared/styles/category';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

export default function TransactionRow({
  transaction,
  category,
  account,
  onPress,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const color = category?.color ?? COLORS.neutral;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nameTransaction(transaction, category, account)}
      onPress={() => onPress(transaction)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.iconContainer, { backgroundColor: color }]}>
        <Ionicons
          name={category?.icon ?? 'help-outline'}
          size={20}
          color={getOnCategoryColor(COLORS, color)}
        />
      </View>
      <View style={styles.texts}>
        <Text style={styles.label}>{category?.name ?? 'Sin categoría'}</Text>
        {!account && <Text style={styles.subText}>Sin cuenta</Text>}
      </View>
      <Text
        style={[
          styles.amount,
          {
            color:
              transaction.type === 'GASTOS' ? COLORS.error : COLORS.success,
          },
        ]}
      >
        {transaction.type === 'GASTOS' ? '-' : ''}
        {transaction.amount.toFixed(2)}€
      </Text>
    </Pressable>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  iconContainer: {
    ...getCategoryBorder(COLORS),
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  texts: {
    flex: 1,
  },
  label: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  subText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
  amount: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.5,
  },
}));
