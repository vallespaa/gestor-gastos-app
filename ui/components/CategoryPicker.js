import { View } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS } from '../../shared/styles/global';

export default function CategoryPicker({
  categories,
  selectedCategory,
  onCategoryChange,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const selectedName = categories.find(
    ({ id }) => id === selectedCategory,
  )?.name;
  return (
    <View style={styles.pickerContainer}>
      <Picker
        // Con lo elegido, como en AccountPicker
        accessibilityLabel={`Categoría: ${selectedName ?? 'sin elegir'}`}
        selectedValue={selectedCategory}
        onValueChange={(itemValue) => onCategoryChange(itemValue)}
        style={styles.picker}
        dropdownIconColor={COLORS.pickerArrow}
      >
        <Picker.Item
          style={styles.option}
          label="Selecciona una categoría"
          value=""
        />
        {categories.map((cat) => (
          <Picker.Item
            style={styles.option}
            key={cat.id}
            label={cat.name}
            value={cat.id}
          />
        ))}
      </Picker>
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  pickerContainer: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.md,
    // Android pinta el fondo de la opción también aquí, sobre las esquinas
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  picker: {
    // Sin alto fijo: el texto nativo se corta si no cabe con su relleno.
    minHeight: 48,
    width: '100%',
    color: COLORS.inputText,
  },
  // Sin esto, la lista desplegada tiene los colores del móvil
  option: {
    color: COLORS.plainText,
    backgroundColor: COLORS.surface,
  },
}));
