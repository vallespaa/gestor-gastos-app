import { Alert } from 'react-native';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  failNextRead,
  holdNextRead,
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
const data = {
  accounts: [{ id: 'a1', name: 'Tarjeta' }],
  categories: [food],
  transactions: [],
  transfers: [],
  adjustments: [],
};
const LISTS = Object.keys(data);

const CATEGORY_IN_USE = [
  'No se puede eliminar',
  'Esta categoría tiene transacciones asociadas. Cámbialas de categoría o elimínalas antes de eliminar esta categoría.',
];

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

const openCategory = () => openScreen(CategoryFormScreen, { category: food });

describe('deleting a category with transactions', () => {
  const saved = { ...data, transactions: [expense] };
  beforeEach(() => resetStorage(saved));

  const expectKept = async () => {
    expect(alerts()).toEqual([CATEGORY_IN_USE]);
    expect(await everything()).toEqual(saved);
  };

  it('is refused when the data has loaded', async () => {
    const screen = await openCategory();
    await screen.press('Eliminar categoría');
    await confirmDelete();
    await expectKept();
  });

  it('is refused while the data has not loaded', async () => {
    holdNextRead('transactions');
    const screen = await openCategory();
    await screen.press('Eliminar categoría');
    await confirmDelete();
    await expectKept();
  });

  it('is refused when the data failed to load', async () => {
    failNextRead('transactions');
    const screen = await openCategory();
    await screen.press('Eliminar categoría');
    await confirmDelete();
    await expectKept();
  });

  it('is refused when the data loads with the confirmation open', async () => {
    const release = holdNextRead('transactions');
    const screen = await openCategory();
    await screen.press('Eliminar categoría');
    await settle(release);
    await confirmDelete();
    await expectKept();
  });

  it('deletes nothing when the movements cannot be read', async () => {
    breakReads('transactions');
    const screen = await openCategory();
    await screen.press('Eliminar categoría');
    await confirmDelete();

    const [[title, message]] = alerts();
    expect(title).toBe('No se puede eliminar');
    expect(message).toMatch(
      /^No se ha podido comprobar si .* no se ha borrado/,
    );
    expect(await everything()).toEqual(saved);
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
