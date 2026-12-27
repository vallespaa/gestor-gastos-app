import { TextInput } from 'react-native';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';

// El `TextInput` de toda la app. El de React Native toma del tema de Android
// los colores que no se le dicen, y ese puede no ser el de la app.
//
// `name` dice para qué es el campo, y es obligatorio. En Android, TalkBack no lee
// `accessibilityLabel` si el campo tiene texto o ejemplo: lee ese texto, y
// después `accessibilityHint`. No hace falta si el ejemplo ya dice el nombre.
export default function ThemedTextInput({ style, name, ...props }) {
  const COLORS = useColors();
  const styles = useStyles();
  const isNameRead = !props.value && props.placeholder === name;

  return (
    <TextInput
      style={[styles.input, style]}
      placeholderTextColor={COLORS.placeholder}
      accessibilityLabel={name}
      accessibilityHint={name && !isNameRead ? `Campo: ${name}` : undefined}
      {...props}
    />
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  input: {
    color: COLORS.inputText,
  },
}));
