import { useState } from 'react';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../../../../app/domain/errors/DeletionOutdatedError';

// Pregunta en el panel qué hacer con unos movimientos y lo hace. `question` es
// lo que se pregunta, o null si el panel está cerrado.
export function useMovementsQuestion() {
  const [question, setQuestion] = useState(null);
  const [isWriting, setIsWriting] = useState(false);

  // Cada pregunta lleva su `answer`, que solo atiende a la primera respuesta:
  // confirmar dos veces, o cancelar con el cambio en marcha, no hace nada.
  const askInPanel = (next) =>
    new Promise((answer) => {
      setIsWriting(false);
      setQuestion({ ...next, answer });
    });

  // Devuelve null si se ha hecho, o lo que hay que volver a preguntar si lo
  // guardado ya no es lo que se confirmó.
  const writeOrRead = async (read, write, choice) => {
    try {
      await write(choice);
      return null;
    } catch (error) {
      if (!(error instanceof DeletionOutdatedError)) throw error;
      return { ...(await read()), isOutdated: true };
    }
  };

  const askAndWrite = async ({
    read,
    write,
    canAsk = () => true,
    askWithoutMovements,
    warn,
  }) => {
    let next = await read();
    if (!canAsk()) return null;

    let choice = null;
    while (next) {
      const isInPanel = next.movementCount > 0;
      if (!isInPanel) setQuestion(null);
      choice = await (isInPanel ? askInPanel : askWithoutMovements)(next);
      if (!choice) return null;

      setIsWriting(true);
      try {
        next = await writeOrRead(read, write, {
          ...choice,
          version: next.version,
        });
      } catch (error) {
        // El panel sigue abierto para repetir, salvo si no se puede hacer.
        if (!isInPanel || error instanceof DeletionBlockedError) throw error;
        warn(error);
      }
    }
    return choice;
  };

  // Pregunta y escribe hasta que sale bien, se cancela o no se puede seguir.
  // Devuelve lo elegido si se ha hecho, o null.
  // - `read` da lo que hay que preguntar, y `write` hace lo elegido.
  // - `canAsk`, si está, dice si aún se puede abrir el panel tras leer.
  // - `askWithoutMovements` pregunta cuando no hay ningún movimiento.
  // - `warn` avisa de un error.
  const run = async (options) => {
    let choice = null;
    try {
      choice = await askAndWrite(options);
    } catch (error) {
      options.warn(error);
    }
    setQuestion(null);
    return choice;
  };

  return {
    run,
    panel: {
      question,
      isBusy: isWriting,
      onConfirm: (choice) => question.answer(choice),
      // Mientras se cierra el panel aún se puede tocar fuera, ya sin pregunta.
      onCancel: () => question?.answer(null),
    },
  };
}
