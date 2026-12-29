import { KeyboardAvoidingView, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// La ventana de la app, en lugar del `Modal` de React Native: en Android ese
// ocupa toda la pantalla, también debajo de las barras, y no encoge con el
// teclado. Aquí el fondo tapa las barras, y el contenido empieza debajo de la de
// arriba y sube con el teclado.
// Cada ventana suma abajo `bottom` de `useSafeAreaInsets` a su relleno, para que
// su color llegue al borde y sus botones no. El teclado ya tapa ese espacio: por
// eso se le resta.
export default function AppModal({ background, children, ...props }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Modal transparent {...props}>
      <View style={[StyleSheet.absoluteFill, background]} />
      <View style={[styles.fill, { paddingTop: top }]}>
        <KeyboardAvoidingView
          behavior="padding"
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
