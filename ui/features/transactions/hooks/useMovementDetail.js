import { useRef } from 'react';
import { useSaveMovement } from '../../../hooks/useSaveMovement';
import { askToDelete } from '../../../utils/askToDelete';

// Guardar y borrar desde el detalle de un movimiento. `movement` es el que se
// está viendo, o null si el detalle está cerrado o cerrándose.
export function useMovementDetail(movement, onClose) {
  const { isSaving, saveMovement } = useSaveMovement({ reusable: true });

  // Mientras se guarda se puede cerrar el detalle y abrir otro movimiento. Al
  // terminar no hay que cerrar ese.
  const shownId = useRef(null);
  shownId.current = movement?.id;
  const closeIfStillShown = () => {
    if (shownId.current === movement.id) onClose();
  };

  const save = (write, failureMessage) =>
    saveMovement(write, { onSaved: closeIfStillShown, failureMessage });

  // Borra el movimiento por el que se pregunta, aunque al responder se esté
  // viendo otro.
  const askAndDelete = async (remove, { title, question, failureMessage }) => {
    if (!movement) return; // cerrándose

    await saveMovement(() => remove(movement.id), {
      confirm: () => askToDelete(title, question),
      onSaved: closeIfStillShown,
      failureMessage,
    });
  };

  return { isSaving, save, askAndDelete };
}
