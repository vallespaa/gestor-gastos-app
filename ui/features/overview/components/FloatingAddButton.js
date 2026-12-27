import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../../../shared/context/ThemeContext';

export default function FloatingAddButton() {
  const COLORS = useColors();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  return (
    <Pressable
      style={{
        position: 'absolute',
        bottom: insets.bottom + 16,
        right: 16,
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 5,
        shadowColor: COLORS.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
      }}
      accessibilityRole="button"
      accessibilityLabel="Añadir movimiento"
      onPress={() => navigation.navigate('AddTransaction')}
    >
      <Ionicons name="add" size={24} color={COLORS.onFill} />
    </Pressable>
  );
}
