import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { MOVEMENTS } from '../../../../app/application/deleteAccount';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { useFormLock } from '../../../hooks/useFormLock';
import { useMovementsQuestion } from './useMovementsQuestion';

const warn = (error) => {
  if (error instanceof DeletionBlockedError) {
    Alert.alert('No se puede continuar', error.message);
  } else {
    Alert.alert(
      'Error',
      'No se pudieron cambiar los movimientos. No ha cambiado nada; puedes intentarlo de nuevo.',
    );
  }
};

const sayNoneLeft = () => {
  Alert.alert('Atención', 'Ya no hay movimientos sin cuenta.');
  return null;
};

// Mueve o borra los movimientos sin cuenta tras preguntar qué hacer con ellos.
export function useOrphanResolution(navigation) {
  const { getOrphanMovements, resolveOrphanMovements } = useAccounts();
  const { isBusy, runLocked } = useFormLock();
  const { run, panel } = useMovementsQuestion();

  const resolve = async () => {
    const choice = await run({
      read: getOrphanMovements,
      write: resolveOrphanMovements,
      // Si se ha salido de Cuentas, el panel se abriría sobre otra pantalla.
      canAsk: () => navigation.isFocused(),
      askWithoutMovements: sayNoneLeft,
      warn,
    });
    if (choice) {
      Alert.alert(
        'Éxito',
        choice.movements === MOVEMENTS.MOVE
          ? 'Movimientos movidos correctamente'
          : 'Movimientos borrados correctamente',
      );
    }
    // Cuentas sigue abierta: a diferencia de un formulario, se desbloquea.
    return false;
  };

  return {
    isBusy,
    panel,
    // Sin devolver la promesa: no termina hasta que se responde a la pregunta.
    startResolution: () => {
      runLocked(resolve);
    },
  };
}
