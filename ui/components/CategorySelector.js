import { Pressable, FlatList, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import {
  getCategoryBorder,
  getOnCategoryColor,
} from '../../shared/styles/category';
import { SPACING, BORDER_RADIUS } from '../../shared/styles/global';

const BORDER_WIDTH = 3;

export default function CategorySelector({
  categories,
  selectedCategory,
  onCategoryChange,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const renderCategoryItem = ({ item }) => {
    const { color, icon, id } = item;
    const isSelected = selectedCategory === id;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.iconContainer,
          { backgroundColor: color },
          pressed && styles.pressed,
          isSelected && styles.selected,
        ]}
        onPress={() => onCategoryChange?.(id)}
        accessibilityRole="button"
        accessibilityLabel={item.name}
        accessibilityState={{ selected: isSelected }}
      >
        <Ionicons
          name={icon}
          size={24}
          color={getOnCategoryColor(COLORS, color)}
        />
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={categories}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        renderItem={renderCategoryItem}
        contentContainerStyle={styles.contentContainer}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </View>
  );
}

// Con el relleno que falta para medir lo mismo que la elegida
const thinBorder = (COLORS) => {
  const border = getCategoryBorder(COLORS);
  return (
    border && {
      ...border,
      padding: SPACING.md + BORDER_WIDTH - border.borderWidth,
    }
  );
};

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    marginBottom: SPACING.md,
  },
  contentContainer: {
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
  },
  iconContainer: {
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: BORDER_WIDTH,
    borderColor: COLORS.background,
    ...thinBorder(COLORS),
  },
  selected: {
    padding: SPACING.md,
    borderWidth: BORDER_WIDTH,
    borderColor: COLORS.text,
  },
  pressed: {
    opacity: 0.5,
  },
  separator: {
    width: SPACING.xs,
  },
}));
