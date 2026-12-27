import { View } from 'react-native';
import Text from './ThemedText';
import { Picker } from '@react-native-picker/picker';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS, FONT_SIZES } from '../../shared/styles/global';

// `label` se ve encima del selector y es también su nombre accesible. Lleva la
// cuenta elegida: con nombre, TalkBack no lee lo que hay dentro del selector.
export default function AccountPicker({
  accounts,
  selectedAccount,
  onAccountChange,
  label,
  accessibilityLabel,
  testID,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const selectedName = accounts.find(({ id }) => id === selectedAccount)?.name;
  return (
    <>
      {label && (
        // El lector de pantalla ya lee el nombre en el selector.
        <View aria-hidden>
          <Text style={styles.label}>{label}</Text>
        </View>
      )}
      <View style={styles.pickerContainer}>
        <Picker
          testID={testID}
          accessibilityLabel={`${label ?? accessibilityLabel}: ${selectedName ?? 'sin elegir'}`}
          selectedValue={selectedAccount}
          onValueChange={(itemValue) => onAccountChange(itemValue)}
          style={styles.picker}
          dropdownIconColor={COLORS.pickerArrow}
        >
          <Picker.Item
            style={styles.option}
            label="Selecciona una cuenta"
            value=""
          />
          {accounts.map((account) => (
            <Picker.Item
              style={styles.option}
              key={account.id}
              label={account.name}
              value={account.id}
            />
          ))}
        </Picker>
      </View>
    </>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  label: {
    marginBottom: SPACING.xs,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: COLORS.border,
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
