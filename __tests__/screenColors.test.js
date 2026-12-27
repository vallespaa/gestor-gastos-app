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
  const screen = await openScreen(Screen, params);
  const inTheme = (colors) => {
    const shown = colorsIn(screen.toJSON());
    expect(shown.length).toBeGreaterThan(3);
    const allowed = [...Object.values(colors), ...CATEGORY_COLORS];
    return shown.filter((color) => !allowed.includes(color));
  };

  expect(inTheme(LIGHT_COLORS)).toEqual([]);
  await screen.setColors(OTHER_COLORS);
  expect(inTheme(OTHER_COLORS)).toEqual([]);
});
