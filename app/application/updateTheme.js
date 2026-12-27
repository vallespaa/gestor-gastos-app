import { isTheme } from '../domain/theme';

export const updateTheme = async (repository, theme) => {
  if (!isTheme(theme)) throw new Error(`Invalid theme: ${theme}`);
  await repository.save(theme);
};
