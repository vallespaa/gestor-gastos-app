import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';

// Lee lo guardado en este momento, no lo que haya cargado la pantalla.
// `version` cambia con cualquier cambio en esas listas. `failureMessage` es lo
// que se dice al usuario si no se pueden leer.
const readAccountsAndMovements = async (
  { accounts, transactions, transfers, adjustments },
  failureMessage,
) => {
  try {
    const stored = {
      accounts: await accounts.getAll(),
      transactions: await transactions.getAll(),
      transfers: await transfers.getAll(),
      adjustments: await adjustments.getAll(),
    };
    return { stored, version: JSON.stringify(stored) };
  } catch {
    throw new DeletionBlockedError(failureMessage);
  }
};

export const readForAccountDeletion = (repositories) =>
  readAccountsAndMovements(
    repositories,
    'No se ha podido comprobar si la cuenta tiene movimientos, así que no se ha borrado. Inténtalo de nuevo.',
  );

export const readForOrphans = (repositories) =>
  readAccountsAndMovements(
    repositories,
    'No se han podido comprobar los movimientos sin cuenta, así que no ha cambiado nada. Inténtalo de nuevo.',
  );
