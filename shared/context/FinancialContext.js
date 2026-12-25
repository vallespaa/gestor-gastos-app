import { createContext, useContext } from 'react';
import TransactionAsyncStorageRepository from '../../app/data/transactions/TransactionAsyncStorageRepository';
import TransferAsyncStorageRepository from '../../app/data/transfers/TransferAsyncStorageRepository';
import AdjustmentAsyncStorageRepository from '../../app/data/adjustments/AdjustmentAsyncStorageRepository';
import { getAllTransactions } from '../../app/application/getAllTransactions';
import { createTransaction } from '../../app/application/createTransaction';
import { deleteTransaction } from '../../app/application/deleteTransaction';
import { updateTransaction } from '../../app/application/updateTransaction';
import {
  getAllTransfers,
  getTransfersByAccount as getTransfersByAccountUseCase,
  createTransfer,
  updateTransfer,
  deleteTransfer,
} from '../../app/application/TransferUseCases';
import { getAllAdjustments } from '../../app/application/getAllAdjustments';
import { createAdjustment } from '../../app/application/createAdjustment';
import { updateAdjustment } from '../../app/application/updateAdjustment';
import { deleteAdjustment } from '../../app/application/deleteAdjustment';
import { getAccountBalance as getStoredAccountBalance } from '../../app/domain/movements/getAccountBalance';
import { saveAndReload } from './saveAndReload';
import { LOAD_STATUS, combineLoads, useStoredList } from './useStoredList';

const FinancialContext = createContext();

const txRepo = new TransactionAsyncStorageRepository();
const tfRepo = new TransferAsyncStorageRepository();
const adjRepo = new AdjustmentAsyncStorageRepository();

export const FinancialProvider = ({ children }) => {
  const transactionList = useStoredList(() => getAllTransactions(txRepo));
  const transferList = useStoredList(() => getAllTransfers(tfRepo));
  const adjustmentList = useStoredList(() => getAllAdjustments(adjRepo));

  const { items: transactions, reload: loadTransactions } = transactionList;
  const { items: transfers, reload: loadTransfers } = transferList;
  const { items: adjustments, reload: loadAdjustments } = adjustmentList;

  // Los balances salen de las tres listas: con una sin cargar serían parciales.
  const { status, retry } = combineLoads(
    transactionList,
    transferList,
    adjustmentList,
  );
  const isReady = status === LOAD_STATUS.READY;

  // TRANSACTIONS

  // Agregar una nueva transacción
  const addTransaction = (transaction) =>
    saveAndReload(
      () => createTransaction(txRepo, transaction),
      loadTransactions,
    );

  // Eliminar una transacción
  const removeTransaction = (id) =>
    saveAndReload(() => deleteTransaction(txRepo, id), loadTransactions);

  // Editar una transacción
  const editTransaction = (updatedTransaction) =>
    saveAndReload(
      () => updateTransaction(txRepo, updatedTransaction),
      loadTransactions,
    );

  // TRANSFERS

  // Agregar una nueva transferencia
  const addTransfer = (transfer) =>
    saveAndReload(() => createTransfer(tfRepo, transfer), loadTransfers);

  // Eliminar una transferencia
  const removeTransfer = (id) =>
    saveAndReload(() => deleteTransfer(tfRepo, id), loadTransfers);

  // Editar una transferencia
  const editTransfer = (updatedTransfer) =>
    saveAndReload(() => updateTransfer(tfRepo, updatedTransfer), loadTransfers);

  // Obtener transferencias de una cuenta
  const getTransfersByAccount = async (accountId) => {
    if (!accountId) {
      return null;
    }
    return await getTransfersByAccountUseCase(tfRepo, accountId);
  };

  // ADJUSTMENTS

  // Agregar un nuevo ajuste
  const addAdjustment = (adjustment) =>
    saveAndReload(() => createAdjustment(adjRepo, adjustment), loadAdjustments);

  // Eliminar un ajuste
  const removeAdjustment = (id) =>
    saveAndReload(() => deleteAdjustment(adjRepo, id), loadAdjustments);

  // Editar un ajuste
  const editAdjustment = (updatedAdjustment) =>
    saveAndReload(
      () => updateAdjustment(adjRepo, updatedAdjustment),
      loadAdjustments,
    );

  // Obtener ajustes de una cuenta
  function getAdjustmentsByAccount(accountId) {
    if (!accountId) {
      return null;
    }
    return adjustments.filter((a) => a.accountId === accountId) || [];
  }

  // BALANCE

  // Obtener balance de una cuenta, o null si faltan datos por cargar
  const getAccountBalance = (accountId) => {
    if (!isReady) return null;

    return getStoredAccountBalance(accountId, {
      transactions,
      transfers,
      adjustments,
    });
  };

  // Obtener el balance total, o null si faltan datos por cargar
  const totalBalance = isReady
    ? transactions.reduce(
        (acc, t) => (t.type === 'INGRESOS' ? acc + t.amount : acc - t.amount),
        0,
      ) + adjustments.reduce((acc, a) => acc + a.amount, 0)
    : null;

  return (
    <FinancialContext.Provider
      value={{
        status,
        retry,
        transactions,
        transfers,
        adjustments,
        totalBalance,
        addTransaction,
        removeTransaction,
        editTransaction,
        addTransfer,
        removeTransfer,
        editTransfer,
        getTransfersByAccount,
        addAdjustment,
        removeAdjustment,
        editAdjustment,
        reloadTransactions: loadTransactions,
        reloadTransfers: loadTransfers,
        reloadAdjustments: loadAdjustments,
        getAdjustmentsByAccount,
        getAccountBalance,
      }}
    >
      {children}
    </FinancialContext.Provider>
  );
};

export const useFinancial = () => {
  return useContext(FinancialContext);
};
