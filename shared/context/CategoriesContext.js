import { createContext, useContext } from 'react';
import CategoryAsyncStorageRepository from '../../app/data/categories/CategoryAsyncStorageRepository';
import TransactionAsyncStorageRepository from '../../app/data/transactions/TransactionAsyncStorageRepository';
import { getAllCategories } from '../../app/application/getAllCategories';
import { createCategory } from '../../app/application/createCategory';
import { deleteCategory } from '../../app/application/deleteCategory';
import { updateCategory } from '../../app/application/updateCategory';
import { saveAndReload } from './saveAndReload';
import { useStoredList } from './useStoredList';

const CategoriesContext = createContext();

const repository = new CategoryAsyncStorageRepository();
const txRepo = new TransactionAsyncStorageRepository();

export const CategoriesProvider = ({ children }) => {
  const {
    items: categories,
    status,
    retry,
    reload: loadCategories,
  } = useStoredList(() => getAllCategories(repository));

  function getCategories(type) {
    if (!type) {
      return categories;
    }
    return categories.filter((cat) => cat.type === type);
  }

  function getCategoryById(id) {
    if (!id) {
      return null;
    }
    return categories.find((c) => c.id === id) || null;
  }

  // Agregar una nueva categoría
  const addCategory = (category) =>
    saveAndReload(() => createCategory(repository, category), loadCategories);

  // Eliminar una categoría
  const removeCategory = (id) =>
    saveAndReload(
      () =>
        deleteCategory({ categories: repository, transactions: txRepo }, id),
      loadCategories,
    );

  // Editar una categoría
  const editCategory = (updatedCategory) =>
    saveAndReload(
      () => updateCategory(repository, updatedCategory),
      loadCategories,
    );

  return (
    <CategoriesContext.Provider
      value={{
        categories,
        status,
        retry,
        getCategories,
        getCategoryById,
        addCategory,
        removeCategory,
        editCategory,
      }}
    >
      {children}
    </CategoriesContext.Provider>
  );
};

export const useCategories = () => {
  return useContext(CategoriesContext);
};
