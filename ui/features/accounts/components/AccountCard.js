import { View, Pressable } from 'react-native';
import Text from '../../../components/ThemedText';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

// Sin balance (null) mientras faltan datos para calcularlo
export default function AccountCard({ account, balance, onPress }) {
  const COLORS = useColors();
  const styles = useStyles();
  const { name } = account;
  const hasBalance = balance !== null;
  const signColor = balance >= 0 ? COLORS.success : COLORS.error;
  const balanceColor = hasBalance ? signColor : COLORS.textMuted;

  return (
    <Pressable
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() => onPress?.(account)}
    >
      <View style={styles.card}>
        <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">
          {name}
        </Text>
        <Text
          testID={`saldo-${name}`}
          style={[styles.balance, { color: balanceColor }]}
        >
          {hasBalance ? `${Number(balance).toFixed(2)} €` : '—'}
        </Text>
      </View>
    </Pressable>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  card: {
    backgroundColor: COLORS.card,
    width: '100%',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '400',
  },
  balance: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
}));
