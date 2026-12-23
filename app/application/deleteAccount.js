import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';
import {
  ACCOUNT_USAGE,
  getAccountUsage,
} from '../domain/validation/getAccountUsage';

const WARNINGS = {
  [ACCOUNT_USAGE.TRANSACTIONS]:
    'Esta cuenta tiene transacciones asociadas. Cámbialas de cuenta o elimínalas antes de eliminar esta cuenta.',
  [ACCOUNT_USAGE.TRANSFERS]:
    'Esta cuenta tiene transferencias asociadas. Elimina esas transferencias antes de eliminar esta cuenta.',
};

const readMovements = async (transactions, transfers) => {
  try {
    return {
      transactions: await transactions.getAll(),
      transfers: await transfers.getAll(),
    };
  } catch {
    throw new DeletionBlockedError(
      'No se ha podido comprobar si la cuenta tiene movimientos, así que no se ha borrado. Inténtalo de nuevo.',
    );
  }
};

// Comprueba lo guardado en este momento, no lo que haya cargado la pantalla.
export const deleteAccount = async (
  { accounts, transactions, transfers },
  id,
) => {
  const usage = getAccountUsage(
    id,
    await readMovements(transactions, transfers),
  );
  if (usage) throw new DeletionBlockedError(WARNINGS[usage]);

  await accounts.deleteWithAdjustments(id);
};
