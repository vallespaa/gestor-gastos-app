import { Alert } from 'react-native';

// Pregunta si se elimina y devuelve la respuesta. Solo cuenta la primera: una
// segunda pulsación en «Eliminar» no hace nada.
export const askToDelete = (title, message) =>
  new Promise((answer) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => answer(false) },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => answer(true),
        },
      ],
      // Android cierra un aviso sin respuesta si aparece otro.
      { onDismiss: () => answer(false) },
    );
  });
