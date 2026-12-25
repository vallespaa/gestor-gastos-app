import { Alert } from 'react-native';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import CategoryPicker from '../ui/components/CategoryPicker';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  countWrites,
  holdNextRead,
  repairReads,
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

const NO_ACCOUNT = 'Sin cuenta';
const NO_CATEGORY = 'Sin categoría';
const RETRY = 'Reintentar';

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const food = {
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color: '#ff0000',
  icon: 'cart',
};
const today = new Date().toISOString();
const expense = {
  id: 't1',
  amount: 12.5,
  type: 'GASTOS',
  category: 'c1',
  account: 'a1',
  date: today,
  note: 'Pan',
};
const transfer = {
  id: 'r1',
  fromAccountId: 'a1',
  toAccountId: 'a2',
  amount: 5,
  date: today,
  note: '',
};
const adjustment = { id: 'j1', accountId: 'a1', amount: 100, date: 1 };
const data = {
  accounts: [card, cash],
  categories: [food],
  transactions: [],
  transfers: [],
  adjustments: [],
};

// Without the field, as in old data, or with the id of something deleted.
const missing = [
  ['no', undefined],
  ['a deleted', 'gone'],
];

const openList = async (movements) => {
  await resetStorage({ ...data, ...movements });
  return openScreen(TransactionsScreen);
};
const count = (screen, text) =>
  screen.texts().filter((shown) => shown === text).length;

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  globalThis.alert = jest.fn();
});
afterEach(async () => {
  await closeScreens();
  delete globalThis.alert;
  jest.restoreAllMocks();
});

describe.each(missing)('movements with %s account', (_case, id) => {
  it('shows an adjustment', async () => {
    const screen = await openList({
      adjustments: [{ ...adjustment, accountId: id }],
    });
    expect(count(screen, NO_ACCOUNT)).toBe(1);
    expect(screen.texts()).toContain('100.00€');
  });

  it.each([
    ['origin', { fromAccountId: id }, ['Efectivo', '↳ Sin cuenta']],
    ['destination', { toAccountId: id }, ['Sin cuenta', '↳ Tarjeta']],
    [
      'origin or destination',
      { fromAccountId: id, toAccountId: id },
      ['Sin cuenta', '↳ Sin cuenta'],
    ],
  ])('shows a transfer without %s', async (_side, change, shown) => {
    const screen = await openList({ transfers: [{ ...transfer, ...change }] });
    expect(screen.texts()).toEqual(expect.arrayContaining([...shown, '5.00€']));
  });

  it('says so in a transaction, next to its category', async () => {
    const screen = await openList({
      transactions: [{ ...expense, account: id }],
    });
    expect(count(screen, NO_ACCOUNT)).toBe(1);
    expect(screen.texts()).toEqual(
      expect.arrayContaining(['Comida', '-12.50€']),
    );
  });
});

describe.each(missing)('a transaction with %s category', (_case, id) => {
  const orphan = { ...expense, category: id };
  const row = 'Sin categoría-12.50€';

  it('is shown', async () => {
    const screen = await openList({ transactions: [orphan] });
    expect(count(screen, NO_CATEGORY)).toBe(1);
    expect(screen.texts()).toContain('-12.50€');
    expect(screen.texts()).not.toContain(NO_ACCOUNT);
  });

  it('can be opened and given one', async () => {
    const other = { ...expense, id: 't2', amount: 3 };
    const screen = await openList({ transactions: [orphan, other] });
    await screen.press(row);
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    expect(globalThis.alert).toHaveBeenCalledWith(
      'Por favor selecciona una categoría válida.',
    );
    expect(countWrites()).toBe(0);

    await settle(() =>
      screen.root.findByType(CategoryPicker).props.onCategoryChange('c1'),
    );
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    expect(await stored('transactions')).toEqual([expense, other]);
    expect(count(screen, 'Comida')).toBe(2);
    expect(screen.texts()).not.toContain(NO_CATEGORY);
  });
});

const complete = {
  transactions: [expense],
  transfers: [transfer],
  adjustments: [adjustment],
};
const expectNothingMissing = (screen) => {
  const shown = screen.texts().join('\n');
  expect(shown).not.toContain(NO_ACCOUNT);
  expect(shown).not.toContain(NO_CATEGORY);
};

it('says nothing when no account or category is missing', async () => {
  const screen = await openList(complete);
  expect(screen.texts()).toEqual(
    expect.arrayContaining(['Comida', 'Efectivo', '↳ Tarjeta', 'Tarjeta']),
  );
  expectNothingMissing(screen);
});

describe.each(['accounts', 'categories'])('before the %s are there', (key) => {
  beforeEach(() => resetStorage({ ...data, ...complete }));

  it('does not say that they are missing while they load', async () => {
    const release = holdNextRead(key);
    const screen = await openScreen(TransactionsScreen);
    expect(screen.texts()).toContain('Cargando…');
    expectNothingMissing(screen);

    await settle(release);
    expect(screen.texts()).toContain('Comida');
    expectNothingMissing(screen);
  });

  it('does not say that they are missing when they fail', async () => {
    breakReads(key);
    const screen = await openScreen(TransactionsScreen);
    expect(screen.has(RETRY)).toBe(true);
    expectNothingMissing(screen);

    repairReads();
    await screen.press(RETRY);
    expect(screen.texts()).toContain('Comida');
    expectNothingMissing(screen);
  });
});

it('does not change stored data by showing it', async () => {
  const orphans = {
    transactions: [{ ...expense, account: 'gone', category: 'gone' }],
    transfers: [{ ...transfer, fromAccountId: 'gone' }],
    adjustments: [{ ...adjustment, accountId: 'gone' }],
  };
  const screen = await openList(orphans);
  await screen.press('Sin categoríaSin cuenta-12.50€');

  expect(countWrites()).toBe(0);
  for (const key of Object.keys(orphans)) {
    expect(await stored(key)).toEqual(orphans[key]);
  }
});
