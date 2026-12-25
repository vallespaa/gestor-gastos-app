import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';

// Lee lo guardado en este momento, no lo que haya cargado la pantalla.
// `version` cambia con cualquier cambio en esas listas.
export const readForAccountDeletion = async ({
  accounts,
  transactions,
  transfers,
  adjustments,
}) => {
  try {
    const stored = {
      accounts: await accounts.getAll(),
      transactions: await transactions.getAll(),
      transfers: await transfers.getAll(),
      adjustments: await adjustments.getAll(),
    };
    return { stored, version: JSON.stringify(stored) };
  } catch {
    throw new DeletionBlockedError(
      'No se ha podido comprobar si la cuenta tiene movimientos, así que no se ha borrado. Inténtalo de nuevo.',
    );
  }
};
