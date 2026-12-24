import { createContext, useContext } from 'react';
import AccountAsyncStorageRepository from '../../app/data/accounts/AccountAsyncStorageRepository';
import TransactionAsyncStorageRepository from '../../app/data/transactions/TransactionAsyncStorageRepository';
import TransferAsyncStorageRepository from '../../app/data/transfers/TransferAsyncStorageRepository';
import { getAllAccounts } from '../../app/application/getAllAccounts';
import { createAccount } from '../../app/application/createAccount';
import { deleteAccount } from '../../app/application/deleteAccount';
import { updateAccount } from '../../app/application/updateAccount';
import { useFinancial } from './FinancialContext';
import { saveAndReload } from './saveAndReload';
import { useStoredList } from './useStoredList';

const AccountsContext = createContext();

const repository = new AccountAsyncStorageRepository();
const txRepo = new TransactionAsyncStorageRepository();
const tfRepo = new TransferAsyncStorageRepository();

export const AccountsProvider = ({ children }) => {
  const {
    items: accounts,
    status,
    retry,
    reload: loadAccounts,
  } = useStoredList(() => getAllAccounts(repository));
  const { reloadAdjustments } = useFinancial();

  function getAccountById(id) {
    if (!id) {
      return null;
    }
    return accounts.find((c) => c.id === id) || null;
  }

  // Agregar una nueva cuenta
  const addAccount = (account) =>
    saveAndReload(() => createAccount(repository, account), loadAccounts);

  // Eliminar una cuenta y sus ajustes. Primero se releen los ajustes: la lista
  // de movimientos no puede mostrar uno cuya cuenta ya no está.
  const removeAccount = (id) =>
    saveAndReload(
      () =>
        deleteAccount(
          { accounts: repository, transactions: txRepo, transfers: tfRepo },
          id,
        ),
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
