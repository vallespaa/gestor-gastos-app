import AsyncStorage from '@react-native-async-storage/async-storage';
import ThemeRepository from '../../domain/repositories/ThemeRepository';

// En su propia clave: un fallo aquí no puede afectar a los movimientos.
const STORAGE_KEY = 'theme';

export default class ThemeAsyncStorageRepository extends ThemeRepository {
  // null si no se ha elegido nunca
  async get() {
    return AsyncStorage.getItem(STORAGE_KEY);
  }

  async save(theme) {
    await AsyncStorage.setItem(STORAGE_KEY, theme);
  }
}
