import { getAccountBalance } from './getAccountBalance';
import {
  countMovements,
  moveMovements,
  removeMovements,
} from './reassignMovements';

// Los movimientos sin cuenta: con el campo vacío o ausente, o con el id de una
// cuenta que ya no existe. Se tratan como si fueran todos de una misma cuenta,
// con este id, y así siguen las reglas de una cuenta que se borra. Es un Symbol
// para que no coincida con el id de ninguna cuenta, y nunca se guarda: al mover
// o borrar no queda ningún movimiento con él.
const NO_ACCOUNT = Symbol('sin cuenta');

// Los movimientos con cuenta quedan tal cual.
const gatherOrphans = ({ accounts, transactions, transfers, adjustments }) => {
  const ids = new Set(accounts.map(({ id }) => id));
  const gathered = (id) => (ids.has(id) ? id : NO_ACCOUNT);

  return {
    accounts,
    transactions: transactions.map((t) =>
      ids.has(t.account) ? t : { ...t, account: NO_ACCOUNT },
    ),
    transfers: transfers.map((t) =>
      ids.has(t.fromAccountId) && ids.has(t.toAccountId)
        ? t
        : {
            ...t,
            fromAccountId: gathered(t.fromAccountId),
            toAccountId: gathered(t.toAccountId),
          },
    ),
    adjustments: adjustments.map((a) =>
      ids.has(a.accountId) ? a : { ...a, accountId: NO_ACCOUNT },
    ),
  };
};

const hasNoAccounts = (transfer) =>
  transfer.fromAccountId === NO_ACCOUNT && transfer.toAccountId === NO_ACCOUNT;

// `balance` es lo que suman, y es justo lo que el balance total de la app tiene
// de más respecto a la suma de las cuentas. `lostTransferCount` son las
// transferencias sin ninguna de sus dos cuentas: suman 0 y al mover se quitan.
export const summarizeOrphans = (stored) => {
  const gathered = gatherOrphans(stored);
  const transfers = gathered.transfers.filter((t) => !hasNoAccounts(t));

  return {
    movementCount: countMovements(NO_ACCOUNT, gathered),
    lostTransferCount: gathered.transfers.length - transfers.length,
    // Sin ellas: de una cuenta a sí misma, `getAccountBalance` las restaría.
    balance: getAccountBalance(NO_ACCOUNT, { ...gathered, transfers }),
  };
};

export const moveOrphans = (toAccountId, stored) =>
  moveMovements(NO_ACCOUNT, toAccountId, gatherOrphans(stored));

export const removeOrphans = (stored) =>
  removeMovements(NO_ACCOUNT, gatherOrphans(stored));
