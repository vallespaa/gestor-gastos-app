import { View, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { COLORS, SPACING, BORDER_RADIUS } from '../../shared/styles/global';

export default function CategoryPicker({
  categories,
  selectedCategory,
  onCategoryChange,
}) {
  return (
    <View style={styles.pickerContainer}>
      <Picker
        selectedValue={selectedCategory}
        onValueChange={(itemValue) => onCategoryChange(itemValue)}
        style={styles.picker}
      >
        <Picker.Item label="Selecciona una categoría" value="" />
        {categories.map((cat) => (
          <Picker.Item key={cat.id} label={cat.name} value={cat.id} />
        ))}
      </Picker>
    </View>
  );
}

const styles = StyleSheet.create({
  pickerContainer: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.md,
  },
  picker: {
    // Sin alto fijo: el texto nativo se corta si no cabe con su relleno.
    minHeight: 48,
    width: '100%',
  },
});
