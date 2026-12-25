import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native';
import Modal from 'react-native-modal';
import { MaterialIcons } from '@expo/vector-icons';
import {
  COLORS,
  SPACING,
  BORDER_RADIUS,
  FONT_SIZES,
} from '../../../../shared/styles/global';

const screenHeight = Dimensions.get('window').height;

// La ventana y los botones del detalle de cualquier movimiento. Los campos van
// dentro, con `detailStyles`.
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
  return (
    <Modal
      isVisible={isVisible}
      onBackdropPress={onClose}
      onBackButtonPress={onClose}
      onSwipeComplete={onClose}
      swipeDirection="down"
      style={styles.modal}
      propagateSwipe
    >
      <View style={styles.container}>
        <View style={styles.content}>{children}</View>

        <View style={styles.buttonRow}>
          <Pressable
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
            <MaterialIcons name="delete" size={24} color={COLORS.white} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export const detailStyles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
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
    color: COLORS.gray,
  },
});

const styles = StyleSheet.create({
  modal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  container: {
    height: screenHeight * 0.5,
    padding: SPACING.md,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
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
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  deleteButton: {
    width: 50,
    height: 50,
    backgroundColor: '#F44336',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
