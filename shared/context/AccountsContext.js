import { createContext, useContext } from 'react';
import AccountAsyncStorageRepository from '../../app/data/accounts/AccountAsyncStorageRepository';
import TransactionAsyncStorageRepository from '../../app/data/transactions/TransactionAsyncStorageRepository';
import TransferAsyncStorageRepository from '../../app/data/transfers/TransferAsyncStorageRepository';
import AdjustmentAsyncStorageRepository from '../../app/data/adjustments/AdjustmentAsyncStorageRepository';
import { getAllAccounts } from '../../app/application/getAllAccounts';
import { createAccount } from '../../app/application/createAccount';
import { deleteAccount } from '../../app/application/deleteAccount';
import { getAccountDeletion as getAccountDeletionUseCase } from '../../app/application/getAccountDeletion';
import { updateAccount } from '../../app/application/updateAccount';
import { useFinancial } from './FinancialContext';
import { saveAndReload, saveAndReloadTogether } from './saveAndReload';
import { useStoredList } from './useStoredList';

const AccountsContext = createContext();

const repository = new AccountAsyncStorageRepository();
const txRepo = new TransactionAsyncStorageRepository();
const tfRepo = new TransferAsyncStorageRepository();
const adjRepo = new AdjustmentAsyncStorageRepository();
const repositories = {
  accounts: repository,
  transactions: txRepo,
  transfers: tfRepo,
  adjustments: adjRepo,
};

export const AccountsProvider = ({ children }) => {
  const {
    items: accounts,
    status,
    retry,
    reload: loadAccounts,
  } = useStoredList(() => getAllAccounts(repository));
  const { reloadTransactions, reloadTransfers, reloadAdjustments } =
    useFinancial();

  function getAccountById(id) {
    if (!id) {
      return null;
    }
    return accounts.find((c) => c.id === id) || null;
  }

  // Agregar una nueva cuenta
  const addAccount = (account) =>
    saveAndReload(() => createAccount(repository, account), loadAccounts);

  // Qué pasaría al eliminar una cuenta, según lo guardado en este momento
  const getAccountDeletion = (id) =>
    getAccountDeletionUseCase(repositories, id);

  // Eliminar una cuenta y mover o borrar sus movimientos. Las cuatro listas se
  // muestran a la vez: de una en una, los saldos mezclarían datos de antes y de
  // después.
  const removeAccount = (id, choice) =>
    saveAndReloadTogether(
      () => deleteAccount(repositories, id, choice),
      reloadTransactions,
      reloadTransfers,
      reloadAdjustments,
      loadAccounts,
    );

  // Editar una cuenta
  const editAccount = (updatedAccount) =>
    saveAndReload(
      () => updateAccount(repository, updatedAccount),
      loadAccounts,
    );

  return (
    <AccountsContext.Provider
      value={{
        accounts,
        status,
        retry,
        getAccountById,
        addAccount,
        getAccountDeletion,
        removeAccount,
        editAccount,
      }}
    >
      {children}
    </AccountsContext.Provider>
  );
};

export const useAccounts = () => {
  return useContext(AccountsContext);
};
