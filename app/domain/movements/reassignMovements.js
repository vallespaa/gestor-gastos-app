import { getTransferAmount } from './getAccountBalance';

// Qué pasa con los movimientos de una cuenta que se borra. Las dos funciones
// devuelven listas nuevas y no validan nada: los movimientos antiguos también
// se conservan, y los que no son de la cuenta quedan tal cual.
// Ojo: las transacciones guardan el id de la cuenta en `account`, no en `accountId`.

const isTransferOf = (accountId) => (transfer) =>
  transfer.fromAccountId === accountId || transfer.toAccountId === accountId;

// Las versiones antiguas guardaban ajustes de 0 €. No cambian ningún saldo, así
// que no cuentan como movimientos y se van con la cuenta.
const isEmptyAdjustmentOf = (accountId) => (adjustment) =>
  adjustment.accountId === accountId && adjustment.amount === 0;

export const countMovements = (
  accountId,
  { transactions, transfers, adjustments },
) =>
  transactions.filter((t) => t.account === accountId).length +
  transfers.filter(isTransferOf(accountId)).length +
  adjustments.filter((a) => a.accountId === accountId && a.amount !== 0).length;

// Pasa los movimientos a otra cuenta. Las transferencias entre las dos se
// quitan: serían de una cuenta a sí misma.
export const moveMovements = (
  accountId,
  toAccountId,
  { transactions, transfers, adjustments },
) => {
  const moved = (id) => (id === accountId ? toAccountId : id);

  return {
    transactions: transactions.map((t) =>
      t.account === accountId ? { ...t, account: toAccountId } : t,
    ),
    transfers: transfers.flatMap((transfer) => {
      if (!isTransferOf(accountId)(transfer)) return [transfer];
      const fromAccountId = moved(transfer.fromAccountId);
      const newToAccountId = moved(transfer.toAccountId);
      if (fromAccountId === newToAccountId) return [];
      return [{ ...transfer, fromAccountId, toAccountId: newToAccountId }];
    }),
    adjustments: adjustments
      .filter((a) => !isEmptyAdjustmentOf(accountId)(a))
      .map((a) =>
        a.accountId === accountId ? { ...a, accountId: toAccountId } : a,
      ),
  };
};

// Borra los movimientos. Cada transferencia con otra cuenta que existe deja en
// ella un ajuste con el mismo efecto y la misma fecha, para que conserve su saldo.
export const removeMovements = (
  accountId,
  { accounts, transactions, transfers, adjustments },
) => {
  const nextId = createIdGenerator([
    ...transactions,
    ...transfers,
    ...adjustments,
  ]);

  const replacements = transfers
    .filter(isTransferOf(accountId))
    .flatMap((transfer) => {
      const isOutgoing = transfer.fromAccountId === accountId;
      const otherId = isOutgoing
        ? transfer.toAccountId
        : transfer.fromAccountId;
      const amount = getTransferAmount(transfer);
      const otherExists =
        otherId !== accountId && accounts.some((a) => a.id === otherId);
      if (!otherExists || amount === 0) return [];

      return [
        {
          id: nextId(),
          accountId: otherId,
          amount: isOutgoing ? amount : -amount,
          date: transfer.date,
        },
      ];
    });

  return {
    transactions: transactions.filter((t) => t.account !== accountId),
    transfers: transfers.filter((t) => !isTransferOf(accountId)(t)),
    adjustments: [
      ...adjustments.filter((a) => a.accountId !== accountId),
      ...replacements,
    ],
  };
};

// La hora, como el resto de la app, pero sin repetir ninguno: varios ajustes se
// crean en el mismo milisegundo.
const createIdGenerator = (movements) => {
  const used = new Set(movements.map(({ id }) => String(id)));
  let next = Date.now();

  return () => {
    while (used.has(String(next))) next += 1;
    return String(next++);
  };
};
