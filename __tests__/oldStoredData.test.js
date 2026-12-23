import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAllAccounts } from '../app/application/getAllAccounts';
import { getAllAdjustments } from '../app/application/getAllAdjustments';
import { getAllCategories } from '../app/application/getAllCategories';
import AccountAsyncStorageRepository from '../app/data/accounts/AccountAsyncStorageRepository';
import AdjustmentAsyncStorageRepository from '../app/data/adjustments/AdjustmentAsyncStorageRepository';
import CategoryAsyncStorageRepository from '../app/data/categories/CategoryAsyncStorageRepository';

const category = { color: '#ff0000', icon: 'cart', type: 'GASTOS' };

// Data saved before the validation rules existed must still be readable.
describe('stored data that breaks the validation rules', () => {
  it.each([
    [
      'accounts',
      getAllAccounts,
      AccountAsyncStorageRepository,
      [
        { id: '1', name: '' },
        { id: '2', name: 'Banco' },
        { id: '3', name: 'banco ' },
      ],
    ],
    [
      'categories',
      getAllCategories,
      CategoryAsyncStorageRepository,
      [
        { ...category, id: '1', name: 'Otros' },
        { ...category, id: '2', name: 'Otros' },
        { ...category, id: '3', name: 'Rara', type: 'OTRO' },
      ],
    ],
    [
      'adjustments',
      getAllAdjustments,
      AdjustmentAsyncStorageRepository,
      [{ id: '1', accountId: '1', amount: 0, date: 1 }],
    ],
  ])('lists every one of the %s', async (key, getAll, Repository, stored) => {
    await AsyncStorage.setItem(key, JSON.stringify(stored));
    expect(await getAll(new Repository())).toEqual(stored);
  });
});
