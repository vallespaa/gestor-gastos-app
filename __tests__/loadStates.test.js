import { Alert } from 'react-native';
import { useFinancial } from '../shared/context/FinancialContext';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import CategoriesScreen from '../ui/features/categories/CategoriesScreen';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  failNextRead,
  failReadNumber,
  holdNextRead,
  holdNextReadToFail,
  repairReads,
  resetStorage,
  stored,
} from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
  useFocusEffect: jest.requireActual('@react-navigation/native').useFocusEffect,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-pie-chart', () => () => null);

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
// Tarjeta: 120 - 15 - 5 = 100 €. Efectivo: 5 €. Total: 105 €.
const data = {
  accounts: [card, cash],
  categories: [food],
  transactions: [
    {
      id: 't1',
      amount: 15,
      type: 'GASTOS',
      category: 'c1',
      account: 'a1',
      date: today,
    },
  ],
  transfers: [
    {
      id: 'r1',
      fromAccountId: 'a1',
      toAccountId: 'a2',
      amount: 5,
      date: today,
    },
  ],
  adjustments: [{ id: 'j1', accountId: 'a1', amount: 120, date: today }],
};
const MOVEMENTS = ['transactions', 'transfers', 'adjustments'];
const noMovements = { transactions: [], transfers: [], adjustments: [] };

const LOADING = 'Cargando…';
const NO_BALANCE = 'Saldo no disponible';
const RETRY = 'Reintentar';
const NAME = 'Ej: Cuenta corriente, Ahorros...';

// Which stored lists each screen needs, and what it shows with them.
const overview = {
  open: () => openScreen(OverviewScreen, { period: 'MONTH' }),
  needs: [...MOVEMENTS, 'categories'],
  shows: ['105.00€', 'Comida', '15.00€'],
};
const list = {
  open: () => openScreen(TransactionsScreen),
  needs: [...MOVEMENTS, 'accounts', 'categories'],
  shows: ['105.00€', 'Comida', '-15.00€', '5.00€', '120.00€'],
};
const accounts = {
  open: () => openScreen(AccountsScreen),
  needs: [...MOVEMENTS, 'accounts'],
  shows: ['105.00 €', 'Tarjeta', '100.00 €', 'Efectivo', '5.00 €'],
};
const categories = {
  open: () => openScreen(CategoriesScreen),
  needs: ['categories'],
  shows: ['Comida', '1 CATEGORÍAS'],
};
const cases = Object.entries({ overview, list, accounts, categories }).flatMap(
  ([name, screen]) => screen.needs.map((key) => [name, key, screen]),
);

const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));
const expectShown = (screen, texts) =>
  expect(screen.texts()).toEqual(expect.arrayContaining(texts));
const expectNothingEmpty = (screen) => {
  const all = screen.texts().join('\n');
  expect(all).not.toMatch(/No hay|0 CATEGORÍAS|(^|[^\d])0\.00/);
};
const balances = (screen) =>
  screen.texts().filter((text) => /\d\.\d\d ?€$/.test(text));

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe('screens before their data loads', () => {
  it.each(cases)('%s waits for the %s', async (_name, key, { open, shows }) => {
    const release = holdNextRead(key);
    const screen = await open();

    expectShown(screen, [LOADING]);
    expect(screen.has(RETRY)).toBe(false);
    expectNothingEmpty(screen);

    await settle(release);
    expectShown(screen, shows);
    expect(screen.texts()).not.toContain(LOADING);
  });

  it.each(cases)(
    '%s offers to retry when the %s fail',
    async (_name, key, { open, shows }) => {
      breakReads(key);
      const screen = await open();
      expect(screen.has(RETRY)).toBe(true);
      expectNothingEmpty(screen);

      // Still broken: says so again.
      await screen.press(RETRY);
      expect(screen.has(RETRY)).toBe(true);

      repairReads();
      await screen.press(RETRY);
      expectShown(screen, shows);
      expect(screen.has(RETRY)).toBe(false);
    },
  );

  it('shows that it is loading while it retries', async () => {
    failNextRead('categories');
    const screen = await categories.open();
    const release = holdNextRead('categories');
    await screen.press(RETRY);

    expectShown(screen, [LOADING]);
    expect(screen.has(RETRY)).toBe(false);
    await settle(release);
    expectShown(screen, categories.shows);
  });
});

describe('balances', () => {
  it.each(MOVEMENTS)('are never partial when the %s fail', async (key) => {
    breakReads(key);
    for (const { open } of [overview, list, accounts]) {
      const screen = await open();
      expect(balances(screen)).toEqual([]);
    }
  });

  it.each(MOVEMENTS)(
    'are null in the context when the %s fail',
    async (key) => {
      breakReads(key);
      let financial;
      await openScreen(() => {
        financial = useFinancial();
        return null;
      });
      expect(financial.totalBalance).toBeNull();
      expect(financial.getAccountBalance('a1')).toBeNull();
    },
  );

  it('say in the header that they are not available', async () => {
    breakReads('transfers');
    expectShown(await overview.open(), [NO_BALANCE]);
    expectShown(await list.open(), [NO_BALANCE]);
  });

  it('do not hide the account names', async () => {
    breakReads('transfers');
    expectShown(await accounts.open(), ['Tarjeta', 'Efectivo', '—']);
  });
});

describe('loaded and empty', () => {
  beforeEach(() => resetStorage({ ...data, ...noMovements }));

  it('shows the same as always', async () => {
    expectShown(await overview.open(), ['0.00€', 'No hay datos para mostrar.']);
    expectShown(await list.open(), [
      '0.00€',
      'No hay transacciones registradas.',
    ]);
    expectShown(await accounts.open(), ['TOTAL:', '0.00 €', 'Tarjeta']);

    await resetStorage({ ...data, categories: [] });
    expectShown(await categories.open(), ['No hay categorías', '0 CATEGORÍAS']);
  });
});

describe('editing the balance', () => {
  const BALANCE = 'Balance';
  const openForm = (account = card) =>
    openScreen(AccountFormScreen, { account });
  const total = async () =>
    (await stored('adjustments')).map(({ amount }) => amount);

  it.each(MOVEMENTS)('waits for the %s', async (key) => {
    const release = holdNextRead(key);
    const screen = await openForm();
    expect(screen.input(BALANCE).props.editable).toBe(false);
    expect(screen.input(BALANCE).props.value).toBe('');
    expect(screen.input(BALANCE).props.placeholder).toBe('—');
    expectNothingEmpty(screen);

    await settle(release);
    expect(screen.input(BALANCE).props.editable).toBe(true);
    expect(screen.input(BALANCE).props.value).toBe('100');

    await screen.type(BALANCE, '150');
    await screen.press('Guardar cuenta');
    expect(await total()).toEqual([120, 50]);
  });

  it.each(MOVEMENTS)('is not possible when the %s fail', async (key) => {
    breakReads(key);
    const screen = await openForm();
    expect(screen.input(BALANCE).props.editable).toBe(false);
    expect(screen.texts().join('\n')).toMatch(/No se ha podido cargar/);

    repairReads();
    await screen.press(RETRY);
    expect(screen.input(BALANCE).props.value).toBe('100');
  });

  it.each([
    ['are loading', holdNextRead],
    ['failed', failNextRead],
  ])('still lets rename when the movements %s', async (_case, prepare) => {
    prepare('transactions');
    const screen = await openForm();
    await screen.type(NAME, 'Banco');
    await screen.press('Guardar cuenta');

    expect(alerts()).toEqual([['Éxito', 'Cuenta actualizada correctamente']]);
    expect(await stored('accounts')).toEqual([
      { ...card, name: 'Banco' },
      cash,
    ]);
    expect(await total()).toEqual([120]);
  });

  it('drops a typed balance if the data is no longer available', async () => {
    let financial;
    const OtherScreen = () => {
      financial = useFinancial();
      return null;
    };
    const screen = await openScreen(
      AccountFormScreen,
      { account: card },
      OtherScreen,
    );
    expect(screen.input(BALANCE).props.value).toBe('100');
    await screen.type(BALANCE, '150');

    failNextRead('adjustments');
    await settle(() => financial.reloadAdjustments());
    expect(screen.input(BALANCE).props.editable).toBe(false);
    await screen.press('Guardar cuenta');

    expect(alerts()).toEqual([['Éxito', 'Cuenta actualizada correctamente']]);
    expect(await total()).toEqual([120]);
  });

  it('is not needed to create an account with a balance', async () => {
    MOVEMENTS.forEach(holdNextRead);
    const screen = await openScreen(AccountFormScreen);
    await screen.type(NAME, 'Ahorro');
    await screen.type(BALANCE, '20');
    await screen.press('Guardar cuenta');

    expect(alerts()).toEqual([['Éxito', 'Cuenta creada correctamente']]);
    expect(await total()).toEqual([120, 20]);
  });
});

describe('reading again', () => {
  // The first read starts before the deletion and ends after it.
  it('ignores an old read that ends after a newer one', async () => {
    await resetStorage({ ...data, transactions: [], transfers: [] });
    const release = holdNextRead('adjustments');
    const screen = await openScreen(
      AccountFormScreen,
      { account: card },
      TransactionsScreen,
    );
    await screen.press('Eliminar cuenta');
    await screen.press('Borrar los movimientos');
    await screen.press('Borrar todo y eliminar la cuenta');
    await settle(release);

    expect(await stored('adjustments')).toEqual([]);
    expectShown(screen, ['0.00€', 'No hay transacciones registradas.']);
  });

  it('ignores an old read that fails after a newer one went well', async () => {
    await resetStorage({ ...data, transactions: [], transfers: [] });
    const fail = holdNextReadToFail('adjustments');
    const screen = await openScreen(
      AccountFormScreen,
      { account: card },
      TransactionsScreen,
    );
    await screen.press('Eliminar cuenta');
    await screen.press('Borrar los movimientos');
    await screen.press('Borrar todo y eliminar la cuenta');
    await settle(fail);

    expect(screen.has(RETRY)).toBe(false);
    expectShown(screen, ['0.00€', 'No hay transacciones registradas.']);
  });

  it('hides the list, without breaking it, when reading after a change fails', async () => {
    const screen = await openScreen(
      AccountFormScreen,
      { account: card },
      TransactionsScreen,
    );
    expectShown(screen, list.shows);

    // Saving reads the accounts twice before writing. The third read is the
    // one that brings the change back to the screen.
    failReadNumber('accounts', 3);
    await screen.type(NAME, 'Banco');
    await screen.press('Guardar cuenta');
    expect((await stored('accounts'))[0].name).toBe('Banco');
    expect(screen.texts()).not.toContain('120.00€');

    await screen.press(RETRY);
    expectShown(screen, list.shows);
  });
});

it('still reads transactions saved without an account', async () => {
  const { account: _, ...old } = data.transactions[0];
  await resetStorage({ ...data, transactions: [old] });
  expectShown(await list.open(), ['105.00€', 'Comida', '-15.00€']);
  expectShown(await accounts.open(), ['115.00 €', '5.00 €']);
});
