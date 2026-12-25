import { getAccountBalance } from '../domain/movements/getAccountBalance';
import {
  moveOrphans,
  summarizeOrphans,
} from '../domain/movements/orphanMovements';
import { readForOrphans } from './readAccountsAndMovements';

// Lo que hay que saber antes de resolver los movimientos sin cuenta: cuántos son
// y cómo quedarían los saldos con cada opción. No escribe nada. `version` se pasa
// a `resolveOrphanMovements`, para que no escriba si algo cambia entretanto.
// Al borrarlos, el total de las cuentas no cambia y el de la app lo iguala.
export const getOrphanMovements = async (repositories) => {
  const { stored, version } = await readForOrphans(repositories);
  const { accounts } = stored;
  const summary = summarizeOrphans(stored);
  const totalOf = (movements) =>
    accounts.reduce((acc, a) => acc + getAccountBalance(a.id, movements), 0);
  const total = totalOf(stored);

  return {
    version,
    ...summary,
    total,
    appTotal: total + summary.balance,
    destinations: accounts.map((account) => {
      const moved = moveOrphans(account.id, stored);
      return {
        id: account.id,
        name: account.name,
        balance: getAccountBalance(account.id, stored),
        balanceAfter: getAccountBalance(account.id, moved),
        totalAfter: totalOf(moved),
      };
    }),
  };
};
