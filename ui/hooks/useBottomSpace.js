import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Ninguna barra de Android llega a tanto. Sin este límite, en el APK se restaría
// de la barra un teclado muy bajo, como la tira que sale con uno físico.
const MAX_BAR = 100;

// El sitio de la barra de abajo, para el relleno de las ventanas. En Expo Go 58,
// con el teclado abierto, `bottom` trae los dos: 24 de la barra y 268 del teclado.
// Probablemente es react-native-safe-area-context 5.11, que desde esa versión
// también mira lo que Android entrega a cada vista y se queda con lo mayor. En el
// APK no pasa.
export function useBottomSpace() {
  const { bottom } = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
        setKeyboardHeight(endCoordinates.height),
      ),
      Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);

  return bottom > MAX_BAR ? Math.max(bottom - keyboardHeight, 0) : bottom;
}
