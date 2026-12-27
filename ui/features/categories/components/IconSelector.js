import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import { CATEGORY_ICON_NAMES } from '../../../../shared/constants/constants';
import { SPACING, BORDER_RADIUS } from '../../../../shared/styles/global';

const ITEM_SIZE = 48;
const ITEM_MARGIN = SPACING.xs;

export default function IconSelector({ selectedIcon, onIconSelect, icons }) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Icono"
      style={[styles.iconList]}
    >
      {icons.map((icon) => (
        <Pressable
          key={icon}
          accessibilityRole="radio"
          accessibilityLabel={CATEGORY_ICON_NAMES[icon]}
          aria-checked={selectedIcon === icon}
          style={[
            styles.iconItem,
            selectedIcon === icon && styles.selectedIconItem,
          ]}
          onPress={() => onIconSelect(icon)}
        >
          <Ionicons
            name={icon}
            size={24}
            color={selectedIcon === icon ? COLORS.onFill : COLORS.textMuted}
          />
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  iconList: {
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.xl,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  iconItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    margin: ITEM_MARGIN,
    backgroundColor: COLORS.card,
  },
  selectedIconItem: {
    backgroundColor: COLORS.neutral,
  },
}));
