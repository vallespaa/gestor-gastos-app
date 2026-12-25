// Saldo de una cuenta. Es la única regla: la usan las pantallas y la vista
// previa al borrar una cuenta.
export const getAccountBalance = (
  accountId,
  { transactions, transfers, adjustments },
) => {
  const transTotal = transactions
    .filter((t) => t.account === accountId)
    .reduce(
      (acc, t) => (t.type === 'INGRESOS' ? acc + t.amount : acc - t.amount),
      0,
    );

  const adjTotal = adjustments
    .filter((a) => a.accountId === accountId)
    .reduce((acc, a) => acc + a.amount, 0);

  const transferTotal = transfers
    .filter(
      (tr) => tr.fromAccountId === accountId || tr.toAccountId === accountId,
    )
    .reduce((acc, tr) => {
      const amount = getTransferAmount(tr);
      return tr.fromAccountId === accountId ? acc - amount : acc + amount;
    }, 0);

  return transTotal + adjTotal + transferTotal;
};

// Las transferencias antiguas pueden tener el importe como texto.
export const getTransferAmount = (transfer) => parseFloat(transfer.amount) || 0;
