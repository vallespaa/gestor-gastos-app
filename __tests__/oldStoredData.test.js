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

// The first time the app opens, and the same ones from then on.
it('stores the accounts that come with the app', async () => {
  await AsyncStorage.clear();
  const accounts = [
    { id: '1', name: 'Tarjeta' },
    { id: '2', name: 'Efectivo' },
  ];
  const repository = new AccountAsyncStorageRepository();
  expect(await getAllAccounts(repository)).toEqual(accounts);
  expect(JSON.parse(await AsyncStorage.getItem('accounts'))).toEqual(accounts);
  expect(await getAllAccounts(repository)).toEqual(accounts);
});

// Every other adjustment must stay as it was, byte by byte.
it('updates only the stored adjustment with that id', async () => {
  const other = { id: '1', accountId: 'a1', amount: 5, date: 1 };
  const twin = { ...other, id: '2' };
  await AsyncStorage.setItem('adjustments', JSON.stringify([other, twin]));
  await new AdjustmentAsyncStorageRepository().update({ ...twin, amount: -8 });
  expect(JSON.parse(await AsyncStorage.getItem('adjustments'))).toEqual([
    other,
    { ...twin, amount: -8 },
  ]);
});
