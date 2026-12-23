import AccountRepository from '../../domain/repositories/AccountRepository';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Account from '../../domain/entities/Account';
import AdjustmentAsyncStorageRepository, {
  STORAGE_KEY as ADJUSTMENTS_KEY,
} from '../adjustments/AdjustmentAsyncStorageRepository';
import { DEFAULT_ACCOUNTS } from './DefaultAccounts';

const STORAGE_KEY = 'accounts';
const adjustmentRepository = new AdjustmentAsyncStorageRepository();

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
  // a mitad no puede dejar la cuenta sin su saldo. En iOS no hay esa garantía
  // (docs/KNOWN_ISSUES.md).
  async deleteWithAdjustments(id) {
    const currentAccounts = await this.getAll();
    const currentAdjustments = await adjustmentRepository.getAll();
    const updatedAccounts = currentAccounts.filter((a) => a.id !== id);
    const updatedAdjustments = currentAdjustments.filter(
      (a) => a.accountId !== id,
    );
    await AsyncStorage.multiSet([
      [
        STORAGE_KEY,
        JSON.stringify(updatedAccounts.map((a) => a.toPlainObject())),
      ],
      [ADJUSTMENTS_KEY, JSON.stringify(updatedAdjustments)],
    ]);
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
