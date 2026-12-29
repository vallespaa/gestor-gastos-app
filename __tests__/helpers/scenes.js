import AsyncStorage from '@react-native-async-storage/async-storage';
import { CATEGORY_COLORS } from '../../shared/constants/constants';
import AccountFormScreen from '../../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../../ui/features/accounts/AccountsScreen';
import AddExpenseScreen from '../../ui/features/add/AddExpenseScreen';
import CategoriesScreen from '../../ui/features/categories/CategoriesScreen';
import CategoryFormScreen from '../../ui/features/categories/CategoryFormScreen';
import OverviewScreen from '../../ui/features/overview/OverviewScreen';
import SettingsScreen from '../../ui/features/settings/SettingsScreen';
import TransactionsScreen from '../../ui/features/transactions/TransactionsScreen';
import TransferFormScreen from '../../ui/features/transfers/TransferFormScreen';

// Every screen and window of the app, with data of every kind, for the tests
// that look at all of them. A new screen or window goes here.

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

const TRANSFER_ROW = 'Tarjeta↳ Efectivo3.00€';

export const fillStore = async () => {
  await AsyncStorage.clear();
  for (const [key, list] of Object.entries(store)) {
    await AsyncStorage.setItem(key, JSON.stringify(list));
  }
};

// [name, screen, params]
export const SCREENS = [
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
];

// [name, screen, buttons that open it, a text that only it shows, params]
export const WINDOWS = [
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
];
