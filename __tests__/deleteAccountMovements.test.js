import { Alert } from 'react-native';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import { resetStorage } from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// The example of the issue: Tarjeta has 20 €, Efectivo has 60 €.
const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const adjustments = [
  { id: 'j1', accountId: 'a1', amount: 100, date: 1 },
  { id: 'j2', accountId: 'a2', amount: 10, date: 1 },
];
const transfer = {
  id: 'r1',
  fromAccountId: 'a1',
  toAccountId: 'a2',
  amount: 50,
  date: '2025-01-02T10:00:00.000Z',
  note: 'cajero',
};
const data = {
  accounts: [card, cash],
  categories: [],
  transactions: [],
  transfers: [],
  adjustments,
};

beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => {}));
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

const MOVE = 'Mover a otra cuenta';
const DELETE = 'Borrar los movimientos';

it.each([
  ['a transfer', { transfers: [transfer] }],
  ['only a balance', {}],
])('asks what to do with an account with %s', async (_case, movements) => {
  await resetStorage({ ...data, ...movements });
  const screen = await openScreen(AccountFormScreen, { account: card });
  await screen.press('Eliminar cuenta');

  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.has(MOVE)).toBe(true);
  expect(screen.has(DELETE)).toBe(true);
  expect(screen.has('Cancelar')).toBe(true);
});
