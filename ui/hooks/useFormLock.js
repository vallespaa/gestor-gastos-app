import { useRef, useState } from 'react';

// Un formulario hace una sola cosa a la vez, guardar o eliminar, y solo una
// vez. `action` devuelve si ha terminado: entonces sigue bloqueado, porque
// mientras se cierra aún se puede pulsar. Si no, se desbloquea para repetir.
export function useFormLock() {
  // La ref bloquea en el acto; el estado llega tarde a dos toques seguidos.
  const isLocked = useRef(false);
  const [isBusy, setIsBusy] = useState(false);

  const runLocked = async (action) => {
    if (isLocked.current) return;
    isLocked.current = true;
    setIsBusy(true);

    let isDone = false;
    try {
      isDone = await action();
    } finally {
      if (!isDone) {
        isLocked.current = false;
        setIsBusy(false);
      }
    }
  };

  return { isBusy, runLocked };
}
