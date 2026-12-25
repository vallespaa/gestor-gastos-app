import AccountRepository from '../../domain/repositories/AccountRepository';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Account from '../../domain/entities/Account';
import { STORAGE_KEY as ADJUSTMENTS_KEY } from '../adjustments/AdjustmentAsyncStorageRepository';
import { STORAGE_KEY as TRANSACTIONS_KEY } from '../transactions/TransactionAsyncStorageRepository';
import { STORAGE_KEY as TRANSFERS_KEY } from '../transfers/TransferAsyncStorageRepository';
import { DEFAULT_ACCOUNTS } from './DefaultAccounts';

const STORAGE_KEY = 'accounts';

const movementPairs = ({ transactions, transfers, adjustments }) => [
  [TRANSACTIONS_KEY, JSON.stringify(transactions)],
  [TRANSFERS_KEY, JSON.stringify(transfers)],
  [ADJUSTMENTS_KEY, JSON.stringify(adjustments)],
];

export default class AccountAsyncStorageRepository extends AccountRepository {
  async getAll() {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);

    if (!stored) {
      const defaultAccounts = DEFAULT_ACCOUNTS.map((acc) =>
        Account.fromPlainObject(acc),
      );
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(defaultAccounts.map((a) => a.toPlainObject())),
      );
      return defaultAccounts;
    }

    const accounts = JSON.parse(stored);
    return accounts.map((acc) => Account.fromPlainObject(acc));
  }

  async create(account) {
    const currentAccounts = await this.getAll();
    const updatedAccounts = [...currentAccounts, account];
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updatedAccounts.map((a) => a.toPlainObject())),
    );
  }

  // Un solo multiSet: en Android es una transacción, así que un fallo o un cierre
  // a mitad no puede dejar unas listas cambiadas y otras no. En iOS no hay esa
  // garantía (docs/KNOWN_ISSUES.md).
  async deleteAndReplaceMovements(id, movements) {
    const currentAccounts = await this.getAll();
    const updatedAccounts = currentAccounts.filter((a) => a.id !== id);
    await AsyncStorage.multiSet([
      [
        STORAGE_KEY,
        JSON.stringify(updatedAccounts.map((a) => a.toPlainObject())),
      ],
      ...movementPairs(movements),
    ]);
  }

  // También un solo multiSet, por lo mismo.
  async replaceMovements(movements) {
    await AsyncStorage.multiSet(movementPairs(movements));
  }

  async update(updatedAccount) {
    const currentAccounts = await this.getAll();
    const updatedAccounts = currentAccounts.map((a) =>
      a.id === updatedAccount.id ? updatedAccount : a,
    );
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(updatedAccounts.map((a) => a.toPlainObject())),
    );
  }
}
