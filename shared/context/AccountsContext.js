import { createContext, useContext, useState, useEffect } from 'react';
import AccountAsyncStorageRepository from '../../app/data/accounts/AccountAsyncStorageRepository';
import TransactionAsyncStorageRepository from '../../app/data/transactions/TransactionAsyncStorageRepository';
import TransferAsyncStorageRepository from '../../app/data/transfers/TransferAsyncStorageRepository';
import { getAllAccounts } from '../../app/application/getAllAccounts';
import { createAccount } from '../../app/application/createAccount';
import { deleteAccount } from '../../app/application/deleteAccount';
import { updateAccount } from '../../app/application/updateAccount';
import { useFinancial } from './FinancialContext';

const AccountsContext = createContext();

const repository = new AccountAsyncStorageRepository();
const txRepo = new TransactionAsyncStorageRepository();
const tfRepo = new TransferAsyncStorageRepository();

export const AccountsProvider = ({ children }) => {
  const [accounts, setAccounts] = useState([]);
  const { reloadAdjustments } = useFinancial();

  useEffect(() => {
    loadAccounts();
  }, []);

  function getAccountById(id) {
    if (!id) {
      return null;
    }
    return accounts.find((c) => c.id === id) || null;
  }

  // Cargar las cuentas desde AsyncStorage
  const loadAccounts = async () => {
    const all = await getAllAccounts(repository);
    setAccounts(all);
  };

  // Agregar una nueva cuenta
  const addAccount = async (account) => {
    await createAccount(repository, account);
    await loadAccounts();
  };

  // Eliminar una cuenta y sus ajustes
  const removeAccount = async (id) => {
    await deleteAccount(
      { accounts: repository, transactions: txRepo, transfers: tfRepo },
      id,
    );
    // Primero los ajustes: la lista de movimientos no puede mostrar uno cuya
    // cuenta ya no está.
    try {
      await reloadAdjustments();
    } finally {
      await loadAccounts();
    }
  };

  // Editar una cuenta
  const editAccount = async (updatedAccount) => {
    await updateAccount(repository, updatedAccount);
    await loadAccounts();
  };

  return (
    <AccountsContext.Provider
      value={{
        accounts,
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
