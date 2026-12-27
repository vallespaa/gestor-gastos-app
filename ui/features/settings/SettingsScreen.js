import { useNavigation } from '@react-navigation/native';
import { View, Pressable, ScrollView, Linking } from 'react-native';
import Text from '../../components/ThemedText';
import ThemedView from '../../components/ThemedView';
import ThemeSelector from './components/ThemeSelector';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import {
  createThemedStyles,
  useColors,
} from '../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../shared/styles/global';

export default function SettingsScreen() {
  const COLORS = useColors();
  const styles = useStyles();
  const navigation = useNavigation();

  const handleFeedback = () => {
    const email =
      Constants.expoConfig.extra?.feedbackEmail || 'fallback@example.com';
    const subject = 'Feedback sobre la app';
    const body = 'Hola, quería comentar...';
    const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(mailto);
  };

  return (
    <ThemedView>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>CATEGORÍAS</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Categorías"
          style={styles.item}
          onPress={() => navigation.navigate('Categories')}
        >
          <Ionicons
            name="shapes-outline"
            size={24}
            color={COLORS.text}
            style={styles.icon}
          />
          <Text style={styles.itemText}>Categorías</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cuentas"
          style={styles.item}
          onPress={() => navigation.navigate('Accounts')}
        >
          <Ionicons
            name="wallet-outline"
            size={24}
            color={COLORS.text}
            style={styles.icon}
          />
          <Text style={styles.itemText}>Cuentas</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>APARIENCIA</Text>
        <ThemeSelector />

        <Text style={styles.sectionTitle}>CONTACTO</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Enviar Feedback"
          style={styles.item}
          onPress={handleFeedback}
        >
          <Ionicons
            name="chatbox-outline"
            size={24}
            color={COLORS.text}
            style={styles.icon}
          />
          <Text style={styles.itemText}>Enviar Feedback</Text>
        </Pressable>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Versión de la app:</Text>
          <Text style={styles.footerText}>{Constants.expoConfig.version}</Text>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  content: {
    // Si no cabe se desplaza; si sobra sitio, la versión queda abajo
    flexGrow: 1,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontWeight: '600',
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    fontSize: FONT_SIZES.sm,
    letterSpacing: 0.5,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  icon: {
    marginRight: SPACING.md,
  },
  itemText: {
    fontSize: FONT_SIZES.md,
  },
  footer: {
    marginTop: 'auto',
    alignItems: 'center',
    paddingVertical: SPACING.lg,
  },
  footerText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
}));
