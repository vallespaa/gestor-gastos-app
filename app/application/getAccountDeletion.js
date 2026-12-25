import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';
import { getAccountBalance } from '../domain/movements/getAccountBalance';
import {
  countMovements,
  moveMovements,
  removeMovements,
} from '../domain/movements/reassignMovements';
import { readForAccountDeletion } from './readAccountsAndMovements';

// Lo que hay que saber antes de borrar una cuenta: cuántos movimientos tiene y
// cómo quedarían los saldos con cada opción. No escribe nada. `version` se pasa
// a `deleteAccount`, para que no borre si algo cambia entretanto.
// El total es la suma de los saldos de las cuentas, como en «Cuentas».
export const getAccountDeletion = async (repositories, id) => {
  const { stored, version } = await readForAccountDeletion(repositories);
  if (!stored.accounts.some((account) => account.id === id)) {
    throw new DeletionBlockedError('Esta cuenta ya no existe.');
  }

  const others = stored.accounts.filter((account) => account.id !== id);
  const totalOf = (accounts, movements) =>
    accounts.reduce((acc, a) => acc + getAccountBalance(a.id, movements), 0);

  return {
    version,
    movementCount: countMovements(id, stored),
    balance: getAccountBalance(id, stored),
    total: totalOf(stored.accounts, stored),
    totalAfterDeleting: totalOf(others, removeMovements(id, stored)),
    destinations: others.map((account) => {
      const moved = moveMovements(id, account.id, stored);
      return {
        id: account.id,
        name: account.name,
        balance: getAccountBalance(account.id, stored),
        balanceAfter: getAccountBalance(account.id, moved),
        totalAfter: totalOf(others, moved),
      };
    }),
  };
};
