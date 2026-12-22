export const ACCOUNT_USAGE = {
  TRANSACTIONS: 'transactions',
  TRANSFERS: 'transfers',
};

// Indica qué movimientos impiden borrar la cuenta, o null si no hay ninguno.
// Ojo: las transacciones guardan el id de la cuenta en `account`, no en `accountId`.
export const getAccountUsage = (accountId, { transactions, transfers }) => {
  if (transactions.some((tx) => tx.account === accountId)) {
    return ACCOUNT_USAGE.TRANSACTIONS;
  }

  const hasTransfers = transfers.some(
    (tr) => tr.fromAccountId === accountId || tr.toAccountId === accountId,
  );

  return hasTransfers ? ACCOUNT_USAGE.TRANSFERS : null;
};
