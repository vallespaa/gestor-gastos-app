import { View, FlatList, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  getCategoryBorder,
  getOnCategoryColor,
} from '../../../../shared/styles/category';
import { SPACING } from '../../../../shared/styles/global';

export default function ColorSelector({
  selectedColor,
  onColorSelect,
  colors,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const renderColorItem = ({ item: color }) => (
    <Pressable
      style={[
        styles.colorItem,
        { backgroundColor: color, borderColor: color },
        styles.colorBorder,
        selectedColor === color && styles.selectedColorItem,
      ]}
      onPress={() => onColorSelect(color)}
    >
      {selectedColor === color && (
        <Ionicons
          name="checkmark"
          size={20}
          color={getOnCategoryColor(COLORS, color)}
        />
      )}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={colors}
        keyExtractor={(item) => item}
        horizontal
        showsHorizontalScrollIndicator={false}
        renderItem={renderColorItem}
        contentContainerStyle={styles.contentContainter}
      />
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    marginBottom: SPACING.lg,
  },
  contentContainter: {
    paddingHorizontal: SPACING.md,
  },
  colorItem: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginHorizontal: SPACING.xs,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  colorBorder: {
    ...getCategoryBorder(COLORS),
  },
  selectedColorItem: {
    borderWidth: 2,
    borderColor: COLORS.text,
  },
}));
