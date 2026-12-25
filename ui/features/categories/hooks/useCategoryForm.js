import { useState } from 'react';
import { Alert } from 'react-native';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { ValidationError } from '../../../../app/domain/errors/ValidationError';
import { useCategories } from '../../../../shared/context/CategoriesContext';
import { useFormLock } from '../../../hooks/useFormLock';
import { askToDelete } from '../../../utils/askToDelete';
import {
  CATEGORY_ICONS,
  CATEGORY_COLORS,
} from '../../../../shared/constants/constants';

export function useCategoryForm(editingCategory, navigation) {
  const isEditing = !!editingCategory;
  const [tab, setTab] = useState(editingCategory?.type || 'GASTOS');
  const [categoryName, setCategoryName] = useState(editingCategory?.name || '');
  const [selectedColor, setSelectedColor] = useState(
    editingCategory?.color || CATEGORY_COLORS[0],
  );
  const [selectedIcon, setSelectedIcon] = useState(
    editingCategory?.icon || CATEGORY_ICONS[0],
  );
  // Guardar y eliminar comparten bloqueo: nunca van a la vez.
  const { isBusy, runLocked } = useFormLock();
  const goBackButton = [{ text: 'OK', onPress: () => navigation.goBack() }];

  const { addCategory, editCategory, removeCategory } = useCategories();

  const createNewCategory = async () => {
    const newCategory = {
      id: String(Date.now()),
      name: categoryName.trim(),
      color: selectedColor,
      icon: selectedIcon,
      type: tab,
    };

    await addCategory(newCategory);
  };

  const updateExistingCategory = async () => {
    const updatedCategory = {
      ...editingCategory,
      name: categoryName.trim(),
      color: selectedColor,
      icon: selectedIcon,
      type: tab,
      updatedAt: new Date().toISOString(),
    };

    await editCategory(updatedCategory);
  };

  // Devuelve si se ha guardado.
  const save = async () => {
    try {
      if (isEditing) {
        await updateExistingCategory();
      } else {
        await createNewCategory();
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        Alert.alert('Error', error.message);
      } else {
        Alert.alert(
          'Error',
          isEditing
            ? 'No se pudo actualizar la categoría'
            : 'No se pudo crear la categoría',
        );
      }
      return false;
    }

    Alert.alert(
      'Éxito',
      isEditing
        ? 'Categoría actualizada correctamente'
        : 'Categoría creada correctamente',
      goBackButton,
    );
    return true;
  };

  // Devuelve si se ha eliminado.
  const askAndRemove = async () => {
    const isConfirmed = await askToDelete(
      'Eliminar categoría',
      '¿Estás seguro que deseas eliminar esta categoría? Esta acción no se puede deshacer.',
    );
    if (!isConfirmed) return false;

    try {
      await removeCategory(editingCategory.id);
    } catch (error) {
      if (error instanceof DeletionBlockedError) {
        Alert.alert('No se puede eliminar', error.message);
      } else {
        Alert.alert('Error', 'No se pudo eliminar la categoría');
      }
      return false;
    }

    Alert.alert('Éxito', 'Categoría eliminada correctamente', goBackButton);
    return true;
  };

  return {
    tab,
    categoryName,
    selectedColor,
    selectedIcon,
    isBusy,
    isEditing,

    setTab,
    setCategoryName,
    setSelectedColor,
    setSelectedIcon,
    handleSave: () => runLocked(save),
    // Sin devolver la promesa: no termina hasta que se responde a la pregunta.
    handleDelete: () => {
      runLocked(askAndRemove);
    },
  };
}
