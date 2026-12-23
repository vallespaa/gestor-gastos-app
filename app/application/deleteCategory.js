import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';

const readTransactions = async (transactions) => {
  try {
    return await transactions.getAll();
  } catch {
    throw new DeletionBlockedError(
      'No se ha podido comprobar si la categoría tiene transacciones, así que no se ha borrado. Inténtalo de nuevo.',
    );
  }
};

// Comprueba lo guardado en este momento, no lo que haya cargado la pantalla.
export const deleteCategory = async ({ categories, transactions }, id) => {
  const stored = await readTransactions(transactions);

  if (stored.some((tx) => tx.category === id)) {
    throw new DeletionBlockedError(
      'Esta categoría tiene transacciones asociadas. Cámbialas de categoría o elimínalas antes de eliminar esta categoría.',
    );
  }

  await categories.delete(id);
};
