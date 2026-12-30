import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Lo que mide el teclado, o 0 si está cerrado. Al cerrarse, Android da el alto sin
// las barras, y KeyboardAvoidingView dejaría un hueco: con 0 se apaga.
const useKeyboardHeight = () => {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) =>
        setHeight(endCoordinates.height),
      ),
      Keyboard.addListener('keyboardDidHide', () => setHeight(0)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return height;
};

// La ventana de la app, en lugar del `Modal` de React Native: en Android ese
// ocupa toda la pantalla, también debajo de las barras, y no encoge con el
// teclado. Aquí el fondo tapa las barras, y el contenido empieza debajo de la de
// arriba y sube con el teclado.
// Cada ventana suma abajo `bottom` de `useSafeAreaInsets` a su relleno, para que
// su color llegue al borde y sus botones no. El teclado ya tapa ese espacio: por
// eso se le resta.
// En Expo Go es Android quien encoge la ventana, y no hay que añadir nada. En
// Expo Go 58 se vio el hueco dos veces: el sitio del teclado llega con su alto
// restado de más, y no se sabe por qué. Se nota en lo que mide la ventana, y no en
// el orden de los avisos. Medio teclado de margen, por las barras.
export default function AppModal({ background, children, ...props }) {
  const { top, bottom } = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { height: fullHeight } = useWindowDimensions();
  const [height, setHeight] = useState(fullHeight);
  const hasShrunk = fullHeight - height > keyboardHeight / 2;
  return (
    <Modal transparent {...props}>
      <View style={[StyleSheet.absoluteFill, background]} />
      <View
        style={[styles.fill, { paddingTop: top }]}
        onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          enabled={keyboardHeight > 0 && !hasShrunk}
          keyboardVerticalOffset={-bottom}
          style={styles.fill}
        >
          {/* Aparte: lo que va pegado abajo no cuenta el relleno de su padre */}
          <View style={styles.fill}>{children}</View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
