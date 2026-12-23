import { Alert } from 'react-native';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  countWrites,
  failNextRead,
  failWriteNumber,
  holdNextRead,
  holdReadNumber,
  resetStorage,
  stored,
} from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const food = {
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color: '#ff0000',
  icon: 'cart',
};
const expense = {
  id: 't1',
  amount: 10,
  type: 'GASTOS',
  category: 'c1',
  account: 'a1',
  date: '2025-01-01',
};
// Saved by 0.3.0 or earlier, when transactions had no account.
const { account: _, ...oldExpense } = { ...expense, category: 'c9' };
const transfer = {
  id: 'r1',
  fromAccountId: 'a2',
  toAccountId: 'a1',
  amount: 5,
  date: '2025-01-01',
};
const adjustments = [
  { id: 'j1', accountId: 'a1', amount: 60, date: 1 },
  { id: 'j2', accountId: 'a2', amount: 7, date: 1 },
  { id: 'j3', accountId: 'a1', amount: 40, date: 1 },
];
const data = {
  accounts: [card, cash],
  categories: [food],
  transactions: [],
  transfers: [],
  adjustments,
};
const LISTS = Object.keys(data);

const inUse = (message) => ['No se puede eliminar', message];
const ACCOUNT_IN_TRANSACTIONS = inUse(
  'Esta cuenta tiene transacciones asociadas. Cámbialas de cuenta o elimínalas antes de eliminar esta cuenta.',
);
const ACCOUNT_IN_TRANSFERS = inUse(
  'Esta cuenta tiene transferencias asociadas. Elimina esas transferencias antes de eliminar esta cuenta.',
);
const CATEGORY_IN_USE = inUse(
  'Esta categoría tiene transacciones asociadas. Cámbialas de categoría o elimínalas antes de eliminar esta categoría.',
);

const everything = async () =>
  Object.fromEntries(
    await Promise.all(LISTS.map(async (key) => [key, await stored(key)])),
  );

const confirmDelete = async () => {
  const buttons = Alert.alert.mock.calls[0][2];
  Alert.alert.mockClear();
  await settle(buttons.find(({ text }) => text === 'Eliminar').onPress);
};
const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));

beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => {}));
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

const openAccount = () => openScreen(AccountFormScreen, { account: card });
const openCategory = () => openScreen(CategoryFormScreen, { category: food });

describe.each([
  [
    'an account with transactions',
    openAccount,
    'Eliminar cuenta',
    'transactions',
    expense,
    ACCOUNT_IN_TRANSACTIONS,
  ],
  [
    'an account with transfers',
    openAccount,
    'Eliminar cuenta',
    'transfers',
    transfer,
    ACCOUNT_IN_TRANSFERS,
  ],
  [
    'a category with transactions',
    openCategory,
    'Eliminar categoría',
    'transactions',
    expense,
    CATEGORY_IN_USE,
  ],
])('deleting %s', (_case, open, trash, key, movement, warning) => {
  const saved = { ...data, [key]: [movement] };
  beforeEach(() => resetStorage(saved));

  const expectKept = async () => {
    expect(alerts()).toEqual([warning]);
    expect(await everything()).toEqual(saved);
  };

  it('is refused when the data has loaded', async () => {
    const screen = await open();
    await screen.press(trash);
    await confirmDelete();
    await expectKept();
  });

  it('is refused while the data has not loaded', async () => {
    holdNextRead(key);
    const screen = await open();
    await screen.press(trash);
    await confirmDelete();
    await expectKept();
  });

  it('is refused when the data failed to load', async () => {
    failNextRead(key);
    const screen = await open();
    await screen.press(trash);
    await confirmDelete();
    await expectKept();
  });

  it('is refused when the data loads with the confirmation open', async () => {
    const release = holdNextRead(key);
    const screen = await open();
    await screen.press(trash);
    await settle(release);
    await confirmDelete();
    await expectKept();
  });

  it('deletes nothing when the movements cannot be read', async () => {
    breakReads(key);
    const screen = await open();
    await screen.press(trash);
    await confirmDelete();

    const [[title, message]] = alerts();
    expect(title).toBe('No se puede eliminar');
    expect(message).toMatch(
      /^No se ha podido comprobar si .* no se ha borrado/,
    );
    expect(await everything()).toEqual(saved);
  });
});

describe('deleting an account that only has adjustments', () => {
  beforeEach(() => resetStorage({ ...data, transactions: [oldExpense] }));

  it.each([
    ['have loaded', () => {}],
    ['have not loaded', () => holdNextRead('adjustments')],
    ['failed to load', () => failNextRead('adjustments')],
  ])('removes its adjustments when they %s', async (_case, prepare) => {
    prepare();
    const screen = await openAccount();
    await screen.press('Eliminar cuenta');
    await confirmDelete();

    expect(alerts()).toEqual([['Éxito', 'Cuenta eliminada correctamente']]);
    expect(await everything()).toEqual({
      ...data,
      transactions: [oldExpense],
      accounts: [cash],
      adjustments: [adjustments[1]],
    });
  });

  it('changes nothing when any of its writes fails', async () => {
    const before = await everything();
    // Fail the first write, then the second... until none is left to fail.
    for (let number = 1; ; number++) {
      failWriteNumber(number);
      const screen = await openAccount();
      await screen.press('Eliminar cuenta');
      await confirmDelete();
      if (countWrites() < number) {
        expect(number).toBeGreaterThan(1);
        break;
      }
      expect(alerts()).toEqual([['Error', 'No se pudo eliminar la cuenta']]);
      expect(await everything()).toEqual(before);
      await closeScreens();
      Alert.alert.mockClear();
    }
  });
});

it('deletes a category without transactions', async () => {
  await resetStorage(data);
  const screen = await openCategory();
  await screen.press('Eliminar categoría');
  await confirmDelete();

  expect(alerts()).toEqual([['Éxito', 'Categoría eliminada correctamente']]);
  expect(await everything()).toEqual({ ...data, categories: [] });
});

// The list stays mounted under the form: it must never see an adjustment
// whose account is already gone.
it('does not break the movements list when an account is deleted', async () => {
  await resetStorage(data);
  const screen = await openScreen(
    AccountFormScreen,
    { account: card },
    TransactionsScreen,
  );
  expect(screen.texts()).toContain('60.00€');

  // Deleting reads the adjustments once; the second read refreshes the screen.
  const release = holdReadNumber('adjustments', 2);
  await screen.press('Eliminar cuenta');
  await confirmDelete();
  expect(await stored('accounts')).toEqual([cash]);
  await settle(release);

  expect(screen.texts()).toContain('7.00€');
  expect(screen.texts()).not.toContain('60.00€');
});
