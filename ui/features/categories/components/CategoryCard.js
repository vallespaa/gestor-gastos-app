import { View, Pressable } from 'react-native';
import Text from '../../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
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

// Sin `onPress` es una vista previa: el lector de pantalla no la lee, porque
// repite el formulario.
export default function CategoryCard({ category, onPress }) {
  const COLORS = useColors();
  const styles = useStyles();
  const { name, color, icon } = category;

  const card = (
    <View style={styles.card}>
      <View style={[styles.iconContainer, { backgroundColor: color }]}>
        <Ionicons
          name={icon}
          size={48}
          color={getOnCategoryColor(COLORS, color)}
        />
      </View>
      <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
        {name || 'Nombre de categoría'}
      </Text>
    </View>
  );

  if (!onPress) return <View aria-hidden>{card}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      style={({ pressed }) => [pressed && styles.pressed]}
      onPress={() => onPress(category)}
    >
      {card}
    </Pressable>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  card: {
    backgroundColor: COLORS.card,
    width: 96,
    height: 120,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xs,
    alignItems: 'center',
    margin: SPACING.sm,
  },
  iconContainer: {
    ...getCategoryBorder(COLORS),
    width: 88,
    height: 88,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    maxWidth: '100%',
    color: COLORS.text,
    fontWeight: '500',
    fontSize: FONT_SIZES.sm,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
}));
