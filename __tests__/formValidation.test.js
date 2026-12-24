import { Alert } from 'react-native';
import AccountPicker from '../ui/components/AccountPicker';
import CategoryPicker from '../ui/components/CategoryPicker';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import { countWrites, resetStorage, stored } from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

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
  date: new Date().toISOString(),
  note: '',
};
const data = {
  accounts: [
    { id: 'a1', name: 'Tarjeta' },
    { id: 'a2', name: 'Efectivo' },
  ],
  categories: [food],
  transactions: [expense],
  transfers: [],
  adjustments: [],
};
const AMOUNT = 'Cantidad (€)';

const realAlert = globalThis.alert;
let warnings;

beforeEach(async () => {
  warnings = [];
  jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, message) => warnings.push(message));
  // Some forms still use the global one.
  globalThis.alert = (message) => warnings.push(message);
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  globalThis.alert = realAlert;
  jest.restoreAllMocks();
});

const expectRefused = async (screen, warning) => {
  expect(warnings).toEqual([warning]);
  expect(countWrites()).toBe(0);
  expect(await stored('transactions')).toEqual([expense]);
  expect(await stored('transfers')).toEqual([]);
  expect(screen.goBack).not.toHaveBeenCalled();
};

describe('a new transaction is refused', () => {
  const chooseAccount = async (screen) => {
    await screen.press('Selecciona cuenta');
    await screen.press('Tarjeta');
  };

  it.each([
    ['no amount', [], 'Por favor ingresa una cantidad mayor que 0.'],
    [
      'an amount that cannot be calculated',
      ['4', 'Dividir', '0'],
      'Por favor ingresa una cantidad mayor que 0.',
    ],
    [
      'a negative amount',
      ['4', 'Restar', '7'],
      'Por favor ingresa una cantidad mayor que 0.',
    ],
  ])('with %s', async (_case, keys, warning) => {
    const screen = await openScreen(AddExpenseScreen);
    for (const key of keys) await screen.press(key);
    await screen.press('Comida');
    await chooseAccount(screen);
    await screen.press('Guardar');
    await expectRefused(screen, warning);
  });

  it('without a category', async () => {
    const screen = await openScreen(AddExpenseScreen);
    await screen.press('4');
    await chooseAccount(screen);
    await screen.press('Guardar');
    await expectRefused(screen, 'Por favor selecciona una categoría válida.');
  });

  it('without an account', async () => {
    const screen = await openScreen(AddExpenseScreen);
    await screen.press('4');
    await screen.press('Comida');
    await screen.press('Guardar');
    await expectRefused(screen, 'Por favor selecciona una cuenta válida.');
  });
});

describe('a transfer is refused', () => {
  it.each([
    ['no amount', '', 'a1', 'a2', 'Por favor ingresa una cantidad válida.'],
    ['text', 'abc', 'a1', 'a2', 'Por favor ingresa una cantidad válida.'],
    [
      'an amount of 0',
      '0',
      'a1',
      'a2',
      'Por favor ingresa una cantidad válida.',
    ],
    ['no origin', '5', '', 'a2', 'Selecciona dos cuentas válidas'],
    ['no destination', '5', 'a1', '', 'Selecciona dos cuentas válidas'],
    [
      'the same account twice',
      '5',
      'a1',
      'a1',
      'La cuenta origen y destino deben ser diferentes',
    ],
  ])('with %s', async (_case, amount, from, to, warning) => {
    const screen = await openScreen(TransferFormScreen);
    await screen.type(AMOUNT, amount);
    await screen.pick('cuenta-origen', from);
    await screen.pick('cuenta-destino', to);
    await screen.press('Agregar');
    await expectRefused(screen, warning);
  });
});

describe('updating a transaction is refused', () => {
  const pickers = { category: CategoryPicker, account: AccountPicker };
  const handler = { category: 'onCategoryChange', account: 'onAccountChange' };
  const clear = (screen, field) =>
    settle(() =>
      screen.root.findByType(pickers[field]).props[handler[field]](''),
    );

  it.each([
    ['text', 'abc'],
    ['an amount of 0', '0'],
  ])('with %s', async (_case, amount) => {
    const screen = await openScreen(TransactionsScreen);
    await screen.press('Comida-10.00€');
    await screen.type(AMOUNT, amount);
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    await expectRefused(screen, 'Por favor ingresa una cantidad válida.');
  });

  it.each([
    ['category', 'Por favor selecciona una categoría válida.'],
    ['account', 'Por favor selecciona una cuenta válida.'],
  ])('without its %s', async (field, warning) => {
    const screen = await openScreen(TransactionsScreen);
    await screen.press('Comida-10.00€');
    await clear(screen, field);
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    await expectRefused(screen, warning);
  });
});
