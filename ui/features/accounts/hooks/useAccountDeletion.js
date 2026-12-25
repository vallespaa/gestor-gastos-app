import { useState } from 'react';
import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../../../../app/domain/errors/DeletionOutdatedError';
import { askToDelete } from '../../../utils/askToDelete';

const warn = (error) => {
  if (error instanceof DeletionBlockedError) {
    Alert.alert('No se puede eliminar', error.message);
  } else {
    Alert.alert(
      'Error',
      'No se pudo eliminar la cuenta. No ha cambiado nada; puedes intentarlo de nuevo.',
    );
  }
};

// Borra una cuenta tras preguntar qué hacer con sus movimientos. `question` es
// lo que se pregunta en el panel, o null si está cerrado. El formulario sigue
// bloqueado (`runLocked`) desde que se pregunta hasta que se cancela o falla.
export function useAccountDeletion(account, navigation, runLocked) {
  const { getAccountDeletion, removeAccount } = useAccounts();
  const [question, setQuestion] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Cada pregunta lleva su `answer`, que solo atiende a la primera respuesta:
  // confirmar dos veces, o cancelar con el borrado en marcha, no hace nada.
  const askInPanel = (deletion) =>
    new Promise((answer) => {
      setIsDeleting(false);
      setQuestion({ ...deletion, answer });
    });

  const askInMessage = async ({ isOutdated }) => {
    setQuestion(null);
    const changed = isOutdated ? 'Los datos han cambiado. ' : '';
    const isConfirmed = await askToDelete(
      'Eliminar cuenta',
      `${changed}¿Estás seguro que deseas eliminar esta cuenta? Esta acción no se puede deshacer.`,
    );
    return isConfirmed ? {} : null;
  };

  // Devuelve null si se ha borrado, o lo que hay que volver a preguntar si lo
  // guardado ya no es lo que se confirmó.
  const remove = async (version, choice) => {
    try {
      await removeAccount(account.id, { ...choice, version });
      return null;
    } catch (error) {
      if (!(error instanceof DeletionOutdatedError)) throw error;
      return { ...(await getAccountDeletion(account.id)), isOutdated: true };
    }
  };

  // Pregunta y borra hasta que sale bien, se cancela o no se puede seguir.
  // Devuelve si se ha borrado.
  const askAndRemove = async () => {
    let deletion = await getAccountDeletion(account.id);

    while (deletion) {
      const isInPanel = deletion.movementCount > 0;
      const choice = await (isInPanel ? askInPanel : askInMessage)(deletion);
      if (!choice) return false;

      setIsDeleting(true);
      try {
        deletion = await remove(deletion.version, choice);
      } catch (error) {
        // El panel sigue abierto para repetir, salvo si no se puede borrar.
        if (!isInPanel || error instanceof DeletionBlockedError) throw error;
        warn(error);
      }
    }
    return true;
  };

  const deleteAccount = async () => {
    let isDeleted = false;
    try {
      isDeleted = await askAndRemove();
    } catch (error) {
      warn(error);
    }

    setQuestion(null);
    if (isDeleted) {
      Alert.alert('Éxito', 'Cuenta eliminada correctamente', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    }
    return isDeleted;
  };

  return {
    question,
    isDeleting,
    // Sin devolver la promesa: no termina hasta que se responde a la pregunta.
    startDeletion: () => {
      runLocked(deleteAccount);
    },
    confirmDeletion: (choice) => question.answer(choice),
    // Mientras se cierra el panel aún se puede tocar fuera, ya sin pregunta.
    cancelDeletion: () => question?.answer(null),
  };
}
