import { TextInput } from 'react-native';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';

// El `TextInput` de toda la app. El de React Native toma del tema de Android
// los colores que no se le dicen, y ese puede no ser el de la app.
export default function ThemedTextInput({ style, ...props }) {
  const COLORS = useColors();
  const styles = useStyles();

  return (
    <TextInput
      style={[styles.input, style]}
      placeholderTextColor={COLORS.placeholder}
      {...props}
    />
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  input: {
    color: COLORS.inputText,
  },
}));
