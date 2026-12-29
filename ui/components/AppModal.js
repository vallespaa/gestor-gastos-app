import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Android dibuja las ventanas en toda la pantalla, debajo de las barras, y no
// las encoge con el teclado. Aquí se deja libre el sitio de los tres, para que
// el fondo oscuro no tape la hora y los botones no queden debajo.
function FreeSpace({ children }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { paddingTop: top, paddingBottom: bottom }]}>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {/* Aparte: lo que va pegado abajo no cuenta el relleno de su padre */}
        <View style={styles.fill}>{children}</View>
      </KeyboardAvoidingView>
    </View>
  );
}

// La ventana de la app, en lugar del `Modal` de React Native.
export default function AppModal({ children, ...props }) {
  return (
    <Modal transparent {...props}>
      {Platform.OS === 'android' ? <FreeSpace>{children}</FreeSpace> : children}
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
