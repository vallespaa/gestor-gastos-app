import { Dimensions, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppModal from '../../../components/AppModal';
import Text from '../../../components/ThemedText';
import { MaterialIcons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  SPACING,
  BORDER_RADIUS,
  FONT_SIZES,
} from '../../../../shared/styles/global';

const screenHeight = Dimensions.get('window').height;

// La ventana y los botones del detalle de cualquier movimiento. Los campos van
// dentro, con `useDetailStyles`.
export default function MovementDetailModal({
  isVisible,
  onClose,
  isSaving,
  updateLabel,
  onUpdate,
  deleteLabel,
  onDelete,
  children,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <AppModal
      visible={isVisible}
      background={styles.background}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.area}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={styles.outside}
          onPress={onClose}
        />
        <View
          style={[
            styles.container,
            {
              minHeight: screenHeight * 0.5 + bottom,
              paddingBottom: SPACING.md + bottom,
            },
          ]}
        >
          <ScrollView
            style={styles.fields}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          <View style={styles.buttonRow}>
            <Pressable
              accessibilityRole="button"
              style={[styles.updateButton, isSaving && styles.disabled]}
              onPress={onUpdate}
              disabled={isSaving}
            >
              <Text style={styles.updateText}>{updateLabel}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={deleteLabel}
              style={[styles.deleteButton, isSaving && styles.disabled]}
              onPress={onDelete}
              disabled={isSaving}
            >
              <MaterialIcons name="delete" size={24} color={COLORS.onFill} />
            </Pressable>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

export const useDetailStyles = createThemedStyles((COLORS) => ({
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  notesInput: {
    flex: 1,
    minHeight: 100,
  },
  hint: {
    marginBottom: SPACING.sm,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
}));

const useStyles = createThemedStyles((COLORS) => ({
  background: {
    backgroundColor: COLORS.detailOverlay,
  },
  area: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  outside: {
    flex: 1,
  },
  container: {
    // Crece si los campos no caben, y con el teclado abierto se desplazan: si
    // no, en un móvil pequeño los botones taparían las notas.
    maxHeight: '100%',
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
    justifyContent: 'space-between',
  },
  fields: {
    flexGrow: 1,
    flexShrink: 1,
  },
  content: {
    flexGrow: 1,
    paddingBottom: SPACING.md,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
  },
  updateButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  disabled: {
    opacity: 0.5,
  },
  updateText: {
    color: COLORS.onFill,
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  deleteButton: {
    width: 50,
    height: 50,
    backgroundColor: COLORS.deleteButton,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
