import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { askToDelete } from '../../../utils/askToDelete';
import { useMovementsQuestion } from './useMovementsQuestion';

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

const askInMessage = async ({ isOutdated }) => {
  const changed = isOutdated ? 'Los datos han cambiado. ' : '';
  const isConfirmed = await askToDelete(
    'Eliminar cuenta',
    `${changed}¿Estás seguro que deseas eliminar esta cuenta? Esta acción no se puede deshacer.`,
  );
  return isConfirmed ? {} : null;
};

// Borra una cuenta tras preguntar qué hacer con sus movimientos. El formulario
// sigue bloqueado (`runLocked`) desde que se pregunta hasta que se cancela o
// falla.
export function useAccountDeletion(account, navigation, runLocked) {
  const { getAccountDeletion, removeAccount } = useAccounts();
  const { run, panel } = useMovementsQuestion();

  const deleteAccount = async () => {
    const choice = await run({
      read: () => getAccountDeletion(account.id),
      write: (chosen) => removeAccount(account.id, chosen),
      askWithoutMovements: askInMessage,
      warn,
    });
    if (!choice) return false;

    Alert.alert('Éxito', 'Cuenta eliminada correctamente', [
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
    return true;
  };

  return {
    panel,
    // Sin devolver la promesa: no termina hasta que se responde a la pregunta.
    startDeletion: () => {
      runLocked(deleteAccount);
    },
  };
}
