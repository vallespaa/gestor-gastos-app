import Category from '../domain/entities/Category.js';
import { validateCategory } from '../domain/validation/validateCategory';

export const updateCategory = async (repository, data) => {
  const updatedCategory = Category.fromPlainObject(data);
  const categories = await repository.getAll();
  const current = categories.find(({ id }) => id === updatedCategory.id);

  // Con un id desconocido no se escribe nada, así que no hay nada que validar.
  if (!current) return;

  validateCategory(updatedCategory, categories, current);
  await repository.update(updatedCategory);
};
