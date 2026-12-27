import { Pressable, View, StyleSheet } from 'react-native';
import Text from '../../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { nameAdjustment } from '../utils/movementNames';
import { useColors } from '../../../../shared/context/ThemeContext';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

export default function AdjustmentRow({ adjustment, account, onPress }) {
  const COLORS = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nameAdjustment(adjustment, account)}
      onPress={() => onPress(adjustment)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View
        style={[styles.iconContainer, { backgroundColor: COLORS.background }]}
      >
        <Ionicons name="pencil-outline" size={24} color={COLORS.text} />
      </View>
      <Text style={styles.label}>{account?.name ?? 'Sin cuenta'}</Text>
      <Text
        style={[
          styles.amount,
          { color: adjustment.amount < 0 ? COLORS.error : COLORS.success },
        ]}
      >
        {adjustment.amount.toFixed(2)}€
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  amount: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.5,
  },
});
