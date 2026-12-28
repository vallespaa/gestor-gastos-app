import { Pressable, View } from 'react-native';
import Text from '../../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { nameTransfer } from '../utils/movementNames';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

export default function TransferRow({
  transfer,
  fromAccount,
  toAccount,
  onPress,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nameTransfer(transfer, fromAccount, toAccount)}
      onPress={() => onPress(transfer)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View
        style={[styles.iconContainer, { backgroundColor: COLORS.background }]}
      >
        <Ionicons
          name="swap-horizontal-outline"
          size={20}
          color={COLORS.text}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.subText}>{fromAccount?.name ?? 'Sin cuenta'}</Text>
        <Text style={styles.label}>↳ {toAccount?.name ?? 'Sin cuenta'}</Text>
      </View>
      <Text style={[styles.amount, { color: COLORS.text }]}>
        {transfer.amount.toFixed(2)}€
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
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  label: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  subText: {
    fontSize: FONT_SIZES.md - 2,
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
