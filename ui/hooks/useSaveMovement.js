import { useRef, useState } from 'react';
import { Alert } from 'react-native';

// Guarda un cambio en un movimiento y avisa si algo falla.
// `write` es la función del contexto: si lanza, no se ha guardado y la pantalla
// sigue abierta para repetir; si termina, está guardado y se llama a `onSaved`.
//
// Un formulario ya guardado queda bloqueado: mientras se cierra aún se puede
// pulsar, y se guardaría otra vez. `reusable` es para el detalle, que no se
// desmonta y sirve para el siguiente movimiento.
//
// `confirm` pregunta antes de escribir y devuelve la respuesta. Mientras tanto
// también está bloqueado; si es que no, se desbloquea y no se escribe nada.
export function useSaveMovement({ reusable = false } = {}) {
  // La ref bloquea en el acto; el estado llega tarde a dos toques seguidos.
  const isRunning = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const saveMovement = async (write, { onSaved, failureMessage, confirm }) => {
    if (isRunning.current) return;
    isRunning.current = true;
    setIsSaving(true);

    if (confirm && !(await confirm())) {
      isRunning.current = false;
      setIsSaving(false);
      return;
    }

    let result = null;
    try {
      result = await write();
    } catch {
      Alert.alert('Error', failureMessage);
    }
    if (!result || reusable) {
      isRunning.current = false;
      setIsSaving(false);
    }
    if (!result) return;

    onSaved();
    if (!result.reloaded) {
      Alert.alert(
        'Atención',
        'El cambio se ha guardado, pero no se han podido cargar los datos. Pulsa Reintentar para verlos',
      );
    }
  };

  return { isSaving, saveMovement };
}
