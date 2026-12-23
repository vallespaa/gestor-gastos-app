import Category from '../domain/entities/Category.js';
import { validateCategory } from '../domain/validation/validateCategory';

export const createCategory = async (repository, data) => {
  const category = Category.fromPlainObject(data);
  validateCategory(category, await repository.getAll());
  return await repository.create(category);
};
