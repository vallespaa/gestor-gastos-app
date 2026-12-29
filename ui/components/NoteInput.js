import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppModal from './AppModal';
import TextInput from './ThemedTextInput';
import Text from './ThemedText';
import { MaterialIcons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS, FONT_SIZES } from '../../shared/styles/global';

export default function NoteInput({ note, onChangeNote }) {
  const COLORS = useColors();
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={note.trim() ? 'Editar nota' : 'Añadir nota'}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => setShowModal(true)}
      >
        <MaterialIcons name="create" size={24} color={COLORS.text} />
      </Pressable>

      <AppModal
        visible={showModal}
        background={styles.background}
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={styles.outside}
          onPress={() => setShowModal(false)}
        />
        <View
          style={[
            styles.modalContainer,
            { bottom: 0, paddingBottom: SPACING.md + bottom },
          ]}
        >
          <Text style={styles.modalTitle}>Escribe una nota</Text>
          <TextInput
            style={styles.input}
            name="Notas"
            placeholder="Notas"
            placeholderTextColor={COLORS.textMuted}
            onChangeText={onChangeNote}
            multiline
            textAlignVertical="top"
            value={note}
          />
          <Pressable
            accessibilityRole="button"
            style={styles.closeButton}
            onPress={() => setShowModal(false)}
          >
            <Text style={styles.closeButtonText}>
              {note.trim() ? 'Guardar' : 'Cerrar'}
            </Text>
          </Pressable>
        </View>
      </AppModal>
    </>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  button: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: { opacity: 0.5 },
  background: {
    backgroundColor: COLORS.overlay,
  },
  outside: {
    flex: 1,
  },
  modalContainer: {
    position: 'absolute',
    width: '100%',
    maxHeight: '100%',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  input: {
    color: COLORS.text,
    minHeight: 80,
    maxHeight: 200,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
  },
  closeButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.md,
  },
  closeButtonText: {
    color: COLORS.onFill,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
  },
}));
