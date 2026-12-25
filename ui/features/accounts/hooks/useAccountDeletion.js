import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../../../../app/domain/errors/DeletionOutdatedError';

// Borra una cuenta tras preguntar qué hacer con sus movimientos. `question` es
// lo que se pregunta en el panel, o null si está cerrado.
export function useAccountDeletion(account, navigation) {
  const { getAccountDeletion, removeAccount } = useAccounts();
  const [question, setQuestion] = useState(null);

  // La ref bloquea en el acto; el estado llega tarde a dos toques seguidos.
  const isRunning = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  // Cada vez con lo guardado en ese momento. `isOutdated` indica que se vuelve
  // a preguntar porque ha cambiado.
  const ask = async ({ isOutdated = false } = {}) => {
    const deletion = await getAccountDeletion(account.id);
    if (deletion.movementCount > 0) {
      setQuestion({ ...deletion, isOutdated });
      return;
    }

    setQuestion(null);
    const changed = isOutdated ? 'Los datos han cambiado. ' : '';
    Alert.alert(
      'Eliminar cuenta',
      `${changed}¿Estás seguro que deseas eliminar esta cuenta? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => confirm(deletion.version),
        },
      ],
    );
  };

  const remove = async (choice) => {
    try {
      await removeAccount(account.id, choice);
    } catch (error) {
      if (!(error instanceof DeletionOutdatedError)) throw error;
      await ask({ isOutdated: true });
      return false;
    }

    setQuestion(null);
    Alert.alert('Éxito', 'Cuenta eliminada correctamente', [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
    return true;
  };

  // Tras borrar sigue bloqueado: mientras se cierra el formulario aún se podría
  // guardar un saldo de una cuenta que ya no existe.
  const run = async (action) => {
    if (isRunning.current) return;
    isRunning.current = true;
    setIsBusy(true);

    let isDeleted = false;
    try {
      isDeleted = await action();
    } catch (error) {
      if (error instanceof DeletionBlockedError) {
        setQuestion(null);
        Alert.alert('No se puede eliminar', error.message);
      } else {
        Alert.alert(
          'Error',
          'No se pudo eliminar la cuenta. No ha cambiado nada; puedes intentarlo de nuevo.',
        );
      }
    }
    if (!isDeleted) {
      isRunning.current = false;
      setIsBusy(false);
    }
  };

  const confirm = (version, choice) =>
    run(() => remove({ ...choice, version }));

  return {
    question,
    isBusy,
    startDeletion: () => run(() => ask()),
    confirmDeletion: (choice) => confirm(question.version, choice),
    cancelDeletion: () => {
      if (!isRunning.current) setQuestion(null);
    },
  };
}
