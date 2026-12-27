import { Text } from 'react-native';
import { createThemedStyles } from '../../shared/context/ThemeContext';

// El `Text` de toda la app. El de React Native sale negro si su estilo no dice
// el color, y en un tema oscuro no se leería.
export default function ThemedText({ style, ...props }) {
  const styles = useStyles();

  return <Text style={[styles.text, style]} {...props} />;
}

const useStyles = createThemedStyles((COLORS) => ({
  text: {
    color: COLORS.plainText,
  },
}));
