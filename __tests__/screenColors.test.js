import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';
import { CATEGORY_COLORS } from '../shared/constants/constants';
import { LIGHT_COLORS } from '../shared/styles/global';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import CategoriesScreen from '../ui/features/categories/CategoriesScreen';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import SettingsScreen from '../ui/features/settings/SettingsScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen } from './helpers/openScreen';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-pie-chart', () => () => null);

// A color for each name, so that none can pass for another.
const OTHER_COLORS = Object.fromEntries(
  Object.keys(LIGHT_COLORS).map((name, i) => [name, `#00ff${i + 16}`]),
);

const account = { id: 'a1', name: 'Tarjeta' };
const category = {
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color: CATEGORY_COLORS[0],
  icon: 'cart-outline',
};
const date = new Date().toISOString();
const store = {
  accounts: [account, { id: 'a2', name: 'Efectivo' }],
  categories: [category],
  transactions: ['c1', 'gone'].map((id, i) => ({
    id: `t${i}`,
    type: 'GASTOS',
    amount: 5,
    category: id,
    account: i ? 'gone' : 'a1',
    date,
  })),
  transfers: [
    { id: 'x1', fromAccountId: 'a1', toAccountId: 'a2', amount: 3, date },
  ],
  adjustments: [
    { id: 'j1', accountId: 'a1', amount: 9, date },
    { id: 'j2', accountId: 'a2', amount: -9, date },
  ],
};

const TRANSFER_ROW = 'Efectivo↳ Tarjeta3.00€';

const colorsIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(colorsIn);
  if (!node || typeof node === 'string') return [];
  const { style, ...props } = node.props;
  const own = Object.entries({ ...props, ...StyleSheet.flatten(style) })
    .filter(([name, value]) => /color$/i.test(name) && value !== undefined)
    .map(([, value]) => value);
  return [...own, ...colorsIn(node.children)];
};

beforeEach(async () => {
  await AsyncStorage.clear();
  for (const [key, list] of Object.entries(store)) {
    await AsyncStorage.setItem(key, JSON.stringify(list));
  }
});
afterEach(closeScreens);

// What react-native-modal puts behind a detail, in any theme.
const BACKDROP = 'black';

const changesItsColors = async (screen, ...others) => {
  const inTheme = (colors) => {
    const shown = colorsIn(screen.toJSON());
    expect(shown.length).toBeGreaterThan(3);
    const allowed = [...Object.values(colors), ...CATEGORY_COLORS, ...others];
    return shown.filter((color) => !allowed.includes(color));
  };

  expect(inTheme(LIGHT_COLORS)).toEqual([]);
  await screen.setColors(OTHER_COLORS);
  expect(inTheme(OTHER_COLORS)).toEqual([]);
};

// Also the header, which each screen sets by itself.
it.each([
  ['Mes', OverviewScreen, { period: 'MONTH' }],
  ['Lista', TransactionsScreen],
  ['Añadir', AddExpenseScreen],
  ['Transferencia', TransferFormScreen],
  ['Cuentas', AccountsScreen],
  ['Nueva cuenta', AccountFormScreen],
  ['Editar cuenta', AccountFormScreen, { account }],
  ['Categorías', CategoriesScreen],
  ['Nueva categoría', CategoryFormScreen],
  ['Editar categoría', CategoryFormScreen, { category }],
  ['Ajustes', SettingsScreen],
])('%s changes all its colors while open', async (_, Screen, params = {}) => {
  await changesItsColors(await openScreen(Screen, params));
});

// `inside` is a text that only the open window shows.
it.each([
  [
    'a transaction',
    TransactionsScreen,
    ['Comida-5.00€'],
    'ACTUALIZAR TRANSACCIÓN',
  ],
  ['a transfer', TransactionsScreen, [TRANSFER_ROW], 'Cuenta de origen'],
  ['an adjustment', TransactionsScreen, ['Tarjeta9.00€'], 'ACTUALIZAR AJUSTE'],
  ['the calendar', AddExpenseScreen, ['Fecha: Hoy'], '15'],
  [
    'the calendar over a detail',
    TransactionsScreen,
    ['Comida-5.00€', 'Fecha: Hoy'],
    '15',
  ],
  [
    'choosing an account',
    AddExpenseScreen,
    ['Selecciona cuenta'],
    'Selecciona una cuenta',
  ],
  ['the note', AddExpenseScreen, ['Añadir nota'], 'Escribe una nota'],
  [
    'deleting an account',
    AccountFormScreen,
    ['Eliminar cuenta', 'Mover a otra cuenta'],
    'Mover y eliminar la cuenta',
    { account },
  ],
  [
    'movements without an account',
    AccountsScreen,
    ['Resolver', 'Borrar los movimientos'],
    'Borrar los movimientos sin cuenta',
  ],
])(
  'the window of %s changes all its colors while open',
  async (_, Screen, path, inside, params = {}) => {
    const screen = await openScreen(Screen, params);
    expect(screen.texts()).not.toContain(inside);
    for (const button of path) await screen.press(button);
    expect(screen.texts()).toContain(inside);

    const isDetail = Screen === TransactionsScreen;
    await changesItsColors(screen, ...(isDetail ? [BACKDROP] : []));
    expect(screen.texts()).toContain(inside);
  },
);

it('a detail keeps the amount being typed when the colors change', async () => {
  const screen = await openScreen(TransactionsScreen);
  await screen.press('Comida-5.00€');
  await screen.type('Cantidad (€)', '12,');

  await changesItsColors(screen, BACKDROP);
  expect(screen.input('Cantidad (€)').props.value).toBe('12,');
});

it('the header changes its color when there is no balance', async () => {
  await AsyncStorage.setItem('transactions', '{');
  const screen = await openScreen(OverviewScreen, { period: 'MONTH' });
  expect(screen.texts()).toContain('Saldo no disponible');

  await changesItsColors(screen);
});
