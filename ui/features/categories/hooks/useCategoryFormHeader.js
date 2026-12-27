import { useLayoutEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../../../shared/context/ThemeContext';
import { SPACING } from '../../../../shared/styles/global';

export function useCategoryFormHeader({
  navigation,
  isEditing,
  isLoading,
  onSave,
  onDelete,
}) {
  const COLORS = useColors();
  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: isEditing ? 'Editar Categoría' : 'Nueva Categoría',
      headerRight: renderHeaderRight,
    });
  }, [navigation, isEditing, isLoading, onSave, COLORS]);

  const renderSaveButton = () => (
    <Pressable
      style={({ pressed }) => [
        styles.headerButton,
        { opacity: pressed ? 0.5 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel="Guardar categoría"
      onPress={onSave}
      disabled={isLoading}
    >
      <Ionicons
        name="checkmark-outline"
        size={22}
        color={isLoading ? COLORS.textMuted : COLORS.text}
      />
    </Pressable>
  );

  const renderHeaderRight = () => {
    if (isEditing) {
      return (
        <View style={styles.headerButtonsContainer}>
          <Pressable
            style={({ pressed }) => [
              styles.headerButton,
              { opacity: pressed ? 0.5 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Eliminar categoría"
            onPress={onDelete}
            disabled={isLoading}
          >
            <Ionicons
              name="trash-outline"
              size={22}
              color={isLoading ? COLORS.textMuted : COLORS.error}
            />
          </Pressable>

          {renderSaveButton()}
        </View>
      );
    }

    return renderSaveButton();
  };
}

const styles = {
  headerButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.xs,
  },
};
