import { isTheme, THEMES } from '../domain/theme';

// Nunca falla: sin una opción válida se sigue al móvil, y no se escribe nada.
export const getTheme = async (repository) => {
  try {
    const stored = await repository.get();
    return isTheme(stored) ? stored : THEMES.SYSTEM;
  } catch {
    return THEMES.SYSTEM;
  }
};
