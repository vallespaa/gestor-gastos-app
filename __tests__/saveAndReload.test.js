import { Alert, FlatList } from 'react-native';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import MovementDetailModal from '../ui/features/transactions/components/MovementDetailModal';
import TransactionDetailModal from '../ui/features/transactions/components/TransactionDetailModal';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  breakReadsOnceWritten,
  countWrites,
  failNextRead,
  failWriteNumber,
  holdReadNumber,
  holdReadNumberToFail,
  repairReads,
  resetStorage,
  stopFailingWrites,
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
const home = { ...food, id: 'c2', name: 'Casa' };
const today = new Date().toISOString();
// On cash, so that the card can be deleted.
const expense = {
  id: 't1',
  amount: 10,
  type: 'GASTOS',
  category: 'c1',
  account: 'a2',
  date: today,
  note: '',
};
const bill = { ...expense, id: 't2', amount: 3, category: 'c2' };
const adjustments = [
  { id: 'j1', accountId: 'a1', amount: 100, date: 1 },
  { id: 'j2', accountId: 'a2', amount: 70, date: 1 },
];
const data = {
  accounts: [card, cash],
  categories: [food, home, { ...food, id: 'c3', name: 'Ocio' }],
  transactions: [expense, bill],
  transfers: [],
  adjustments,
};
const [, , leisure] = data.categories;

const everything = async () =>
  Object.fromEntries(
    await Promise.all(
      Object.keys(data).map(async (key) => [key, await stored(key)]),
    ),
  );

const RETRY = 'Reintentar';
const ACCOUNT_NAME = 'Ej: Cuenta corriente, Ahorros...';
const CATEGORY_NAME = 'Ingresa el nombre de la categoría';
const AMOUNT = 'Cantidad (€)';
const SAVED_NOT_LOADED = [
  'Atención',
  'El cambio se ha guardado, pero no se han podido cargar los datos. Pulsa Reintentar para verlos',
];
const BALANCE_NOT_SAVED = [
  'Error',
  'La cuenta se ha guardado, pero no su saldo. Ábrela de nuevo para corregirlo.',
];

const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));
const pressAlert = async (text) => {
  const buttons = Alert.alert.mock.calls.at(-1)[2];
  Alert.alert.mockClear();
  await settle(buttons.find((button) => button.text === text).onPress);
};
const retryAll = async (screen) => {
  repairReads();
  for (let i = 0; i < 3 && screen.has(RETRY); i++) await screen.press(RETRY);
  expect(screen.has(RETRY)).toBe(false);
};
const isDetailOpen = (screen) =>
  screen.root.findByType(TransactionDetailModal).props.isVisible;
const balances = (screen) =>
  screen.texts().filter((text) => /\d\.\d\d ?€$/.test(text));

const newId = expect.any(String);
const openDetail = async () => {
  const screen = await openScreen(TransactionsScreen);
  await screen.press('Comida-10.00€');
  expect(isDetailOpen(screen)).toBe(true);
  return screen;
};
const deleteTransaction = async (screen) => {
  await screen.pressWithoutWaiting('Eliminar transacción');
  await pressAlert('Eliminar');
};
const deleteCategory = async (screen) => {
  await screen.press('Eliminar categoría');
  await pressAlert('Eliminar');
};
// Repeating after a failure starts with the question still open.
const deleteAccount = async (screen) => {
  const confirm = 'Borrar todo y eliminar la cuenta';
  if (!screen.has(confirm)) {
    await screen.press('Eliminar cuenta');
    await screen.press('Borrar los movimientos');
  }
  await screen.press(confirm);
};

// Every operation that writes: how to do it, what it stores, what it says.
// `typed` is what must still be on the screen when it could not be saved.
const operations = {
  'creating a transaction': {
    list: 'transactions',
    open: () => openScreen(AddExpenseScreen, {}, TransactionsScreen),
    fill: async (screen) => {
      await screen.press('4');
      await screen.press('Comida');
      await screen.press('Selecciona cuenta');
      await screen.press('Tarjeta');
    },
    submit: (screen) => screen.press('Guardar'),
    typed: (screen) => screen.texts().includes('Tarjeta'),
    result: {
      transactions: [
        expense,
        bill,
        {
          id: newId,
          amount: 4,
          type: 'GASTOS',
          category: 'c1',
          account: 'a1',
          date: newId,
          note: '',
        },
      ],
    },
    shown: '-4.00€',
    failure: 'No se pudo guardar la transacción.',
  },
  'creating a transfer': {
    list: 'transfers',
    open: () => openScreen(TransferFormScreen, {}, TransactionsScreen),
    fill: async (screen) => {
      await screen.type(AMOUNT, '7,5');
      await screen.pick('cuenta-origen', 'a1');
      await screen.pick('cuenta-destino', 'a2');
    },
    submit: (screen) => screen.press('Agregar'),
    typed: (screen) => screen.input(AMOUNT).props.value === '7,5',
    result: {
      transfers: [
        {
          id: newId,
          fromAccountId: 'a1',
          toAccountId: 'a2',
          amount: 7.5,
          date: newId,
          note: '',
        },
      ],
    },
    shown: '7.50€',
    failure: 'No se pudo guardar la transferencia.',
  },
  'editing a transaction': {
    list: 'transactions',
    open: openDetail,
    fill: (screen) => screen.type(AMOUNT, '12,5'),
    submit: (screen) => screen.press('ACTUALIZAR TRANSACCIÓN'),
    typed: (screen) => screen.input(AMOUNT).props.value === '12,5',
    result: {
      transactions: [expect.objectContaining({ id: 't1', amount: 12.5 }), bill],
    },
    shown: '-12.50€',
    failure: 'No se pudo actualizar la transacción.',
  },
  'deleting a transaction': {
    list: 'transactions',
    open: openDetail,
    fill: () => {},
    submit: deleteTransaction,
    typed: (screen) => screen.input(AMOUNT).props.value === '10',
    result: { transactions: [bill] },
    hidden: '-10.00€',
    failure: 'No se pudo eliminar la transacción.',
  },
  'creating an account': {
    list: 'accounts',
    open: () => openScreen(AccountFormScreen, {}, AccountsScreen),
    fill: (screen) => screen.type(ACCOUNT_NAME, 'Ahorro'),
    submit: (screen) => screen.press('Guardar cuenta'),
    typed: (screen) => screen.input(ACCOUNT_NAME).props.value === 'Ahorro',
    result: { accounts: [card, cash, { id: newId, name: 'Ahorro' }] },
    success: 'Cuenta creada correctamente',
    failure: 'No se pudo crear la cuenta',
  },
  'renaming an account': {
    list: 'accounts',
    open: () =>
      openScreen(AccountFormScreen, { account: card }, AccountsScreen),
    fill: (screen) => screen.type(ACCOUNT_NAME, 'Banco'),
    submit: (screen) => screen.press('Guardar cuenta'),
    typed: (screen) => screen.input(ACCOUNT_NAME).props.value === 'Banco',
    result: { accounts: [{ ...card, name: 'Banco' }, cash] },
    success: 'Cuenta actualizada correctamente',
    failure: 'No se pudo actualizar la cuenta',
  },
  'changing a balance': {
    list: 'adjustments',
    open: () =>
      openScreen(AccountFormScreen, { account: card }, AccountsScreen),
    fill: (screen) => screen.type('Balance', '150'),
    submit: (screen) => screen.press('Guardar cuenta'),
    result: {
      adjustments: [
        ...adjustments,
        expect.objectContaining({ accountId: 'a1', amount: 50 }),
      ],
    },
    shown: '150.00 €',
    success: 'Cuenta actualizada correctamente',
    // Its failed writes have their own tests: the account is saved first.
  },
  'deleting an account': {
    list: 'accounts',
    open: () =>
      openScreen(AccountFormScreen, { account: card }, TransactionsScreen),
    fill: () => {},
    submit: deleteAccount,
    typed: (screen) => screen.input(ACCOUNT_NAME).props.value === 'Tarjeta',
    result: { accounts: [cash], adjustments: [adjustments[1]] },
    hidden: '100.00€',
    success: 'Cuenta eliminada correctamente',
    failure:
      'No se pudo eliminar la cuenta. No ha cambiado nada; puedes intentarlo de nuevo.',
  },
  'creating a category': {
    list: 'categories',
    open: () => openScreen(CategoryFormScreen, {}, TransactionsScreen),
    fill: (screen) => screen.type(CATEGORY_NAME, 'Viajes'),
    submit: (screen) => screen.press('Guardar categoría'),
    typed: (screen) => screen.input(CATEGORY_NAME).props.value === 'Viajes',
    result: {
      categories: [
        ...data.categories,
        expect.objectContaining({ name: 'Viajes', type: 'GASTOS' }),
      ],
    },
    success: 'Categoría creada correctamente',
    failure: 'No se pudo crear la categoría',
  },
  'editing a category': {
    list: 'categories',
    open: () =>
      openScreen(CategoryFormScreen, { category: food }, TransactionsScreen),
    fill: (screen) => screen.type(CATEGORY_NAME, 'Viajes'),
    submit: (screen) => screen.press('Guardar categoría'),
    typed: (screen) => screen.input(CATEGORY_NAME).props.value === 'Viajes',
    result: {
      categories: [
        expect.objectContaining({ id: 'c1', name: 'Viajes' }),
        home,
        leisure,
      ],
    },
    shown: 'Viajes',
    success: 'Categoría actualizada correctamente',
    failure: 'No se pudo actualizar la categoría',
  },
  'deleting a category': {
    list: 'categories',
    open: () =>
      openScreen(CategoryFormScreen, { category: leisure }, TransactionsScreen),
    fill: () => {},
    submit: deleteCategory,
    typed: (screen) => screen.input(CATEGORY_NAME).props.value === 'Ocio',
    result: { categories: [food, home] },
    success: 'Categoría eliminada correctamente',
    failure: 'No se pudo eliminar la categoría',
  },
};
const cases = Object.entries(operations);

const start = async ({ open, fill }) => {
  const screen = await open();
  await fill(screen);
  return screen;
};

// It ended as a save that went well: forms and detail close, or say so first.
const expectFinished = async (screen, { open, success }, extraAlerts = []) => {
  if (success) {
    expect(alerts()).toEqual([['Éxito', success], ...extraAlerts]);
    await pressAlert('OK');
  } else {
    expect(alerts()).toEqual(extraAlerts);
  }
  if (open === openDetail) expect(isDetailOpen(screen)).toBe(false);
  else expect(screen.goBack).toHaveBeenCalledTimes(1);
};

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe('when everything works', () => {
  it.each(cases)('%s ends as always', async (_name, operation) => {
    const screen = await start(operation);
    await operation.submit(screen);

    await expectFinished(screen, operation);
    expect(await everything()).toEqual({ ...data, ...operation.result });
    expect(screen.has(RETRY)).toBe(false);
  });
});

describe('when it is saved but reading it back fails', () => {
  it.each(cases)(
    '%s does not look like a failure',
    async (_name, operation) => {
      const { list, submit, result, shown, hidden, success } = operation;
      const screen = await start(operation);
      breakReadsOnceWritten(list);
      await submit(screen);

      await expectFinished(
        screen,
        operation,
        success ? [] : [SAVED_NOT_LOADED],
      );
      expect(screen.has(RETRY)).toBe(true);

      await retryAll(screen);
      expect(await everything()).toEqual({ ...data, ...result });
      if (shown) {
        expect(screen.texts().filter((text) => text === shown)).not.toEqual([]);
      }
      if (hidden) expect(screen.texts()).not.toContain(hidden);
    },
  );
});

// The list had failed to load, so it can be retried while the read that follows
// the save is still running. What the screen shows is what the retry reads.
describe('when it is retried while reading back', () => {
  const both = ['creating a transaction', 'creating a transfer'];
  const orders = ['before', 'after'];
  const allCases = both.flatMap((name) => orders.map((order) => [name, order]));

  // Saving reads the list once; the second read is the one after it, and the
  // third is the retry.
  const saveAndRetry = async (name, order, holdSecond, holdThird) => {
    const operation = operations[name];
    failNextRead(operation.list);
    const screen = await start(operation);
    const endFirst = holdSecond(operation.list, 2);
    const endRetry = holdThird(operation.list, 3);
    await screen.pressWithoutWaiting(
      name === 'creating a transfer' ? 'Agregar' : 'Guardar',
    );
    await screen.pressWithoutWaiting(RETRY);
    expect(countWrites()).toBe(1);

    const ends =
      order === 'before' ? [endRetry, endFirst] : [endFirst, endRetry];
    await settle(ends[0]);
    await settle(ends[1]);
    expect(await everything()).toEqual({ ...data, ...operation.result });
    expect(screen.goBack).toHaveBeenCalledTimes(1);
    return { screen, operation };
  };

  it.each(allCases)(
    '%s does not warn if the retry went well, ending %s the first read',
    async (name, order) => {
      const { screen, operation } = await saveAndRetry(
        name,
        order,
        holdReadNumberToFail,
        holdReadNumber,
      );
      expect(alerts()).toEqual([]);
      expect(screen.has(RETRY)).toBe(false);
      expect(screen.texts()).toContain(operation.shown);
    },
  );

  it.each(allCases)(
    '%s warns if the retry failed, ending %s the first read',
    async (name, order) => {
      const { screen } = await saveAndRetry(
        name,
        order,
        holdReadNumber,
        holdReadNumberToFail,
      );
      expect(alerts()).toEqual([SAVED_NOT_LOADED]);
      expect(screen.has(RETRY)).toBe(true);
    },
  );
});

describe('when writing fails', () => {
  const withFailure = cases.filter(([, { failure }]) => failure);

  const expectNotSaved = async (screen, { open, typed, failure }) => {
    expect(await everything()).toEqual(data);
    expect(alerts()).toEqual([['Error', failure]]);
    if (open === openDetail) expect(isDetailOpen(screen)).toBe(true);
    expect(screen.goBack).not.toHaveBeenCalled();
    expect(typed(screen)).toBe(true);
  };

  const expectSavedOnRepeat = async (screen, operation) => {
    Alert.alert.mockClear();
    await operation.submit(screen);
    await expectFinished(screen, operation);
    expect(await everything()).toEqual({ ...data, ...operation.result });
  };

  it.each(withFailure)(
    '%s is never taken as saved',
    async (_name, operation) => {
      // Fail the first write, then the second... until none is left to fail.
      for (let number = 1; ; number++) {
        await resetStorage(data);
        Alert.alert.mockClear();
        const screen = await start(operation);
        failWriteNumber(number);
        await operation.submit(screen);
        if (countWrites() < number) {
          expect(number).toBeGreaterThan(1);
          break;
        }
        await expectNotSaved(screen, operation);

        stopFailingWrites();
        await expectSavedOnRepeat(screen, operation);
        await closeScreens();
      }
    },
  );

  // Deleting an account is left out: without reading it does not even ask. It
  // has its own test in deleteAccountMovements.test.js.
  it.each(withFailure.filter(([name]) => name !== 'deleting an account'))(
    '%s is not taken as saved if the list cannot be read either',
    async (_name, operation) => {
      const screen = await start(operation);
      breakReads(operation.list);
      await operation.submit(screen);
      await expectNotSaved(screen, operation);

      repairReads();
      await expectSavedOnRepeat(screen, operation);
    },
  );
});

describe('an account and its balance', () => {
  // The total before is 100 + 70 - 10 - 3 = 157 €.
  const create = {
    params: {},
    name: 'Ahorro',
    balance: '20',
    accounts: [card, cash, { id: newId, name: 'Ahorro' }],
    amount: 20,
    success: 'Cuenta creada correctamente',
    shown: ['Ahorro', '20.00 €', '177.00 €'],
  };
  const edit = {
    params: { account: card },
    name: 'Banco',
    balance: '150',
    accounts: [{ ...card, name: 'Banco' }, cash],
    amount: 50,
    success: 'Cuenta actualizada correctamente',
    shown: ['Banco', '150.00 €', '207.00 €'],
  };
  const both = [
    ['creating', create],
    ['editing', edit],
  ];

  const openAndFill = async ({ params, name, balance }) => {
    const screen = await openScreen(AccountFormScreen, params, AccountsScreen);
    await screen.type(ACCOUNT_NAME, name);
    await screen.type('Balance', balance);
    return screen;
  };

  it.each(
    both.flatMap(([name, form]) =>
      [['accounts'], ['adjustments'], ['accounts', 'adjustments']].map(
        (lists) => [name, lists.join(' and '), form, lists],
      ),
    ),
  )(
    '%s saves both when the %s cannot be read back',
    async (_name, _lists, form, lists) => {
      const screen = await openAndFill(form);
      breakReadsOnceWritten(...lists);
      await screen.press('Guardar cuenta');

      expect(alerts()).toEqual([['Éxito', form.success]]);
      const saved = {
        ...data,
        accounts: form.accounts,
        adjustments: [
          ...adjustments,
          expect.objectContaining({ amount: form.amount }),
        ],
      };
      expect(await everything()).toEqual(saved);
      expect(screen.has(RETRY)).toBe(true);
      expect(screen.texts()).toContain('—');
      expect(screen.texts()).not.toContain('157.00 €');

      if (lists.includes('adjustments') && form === edit) {
        expect(balances(screen)).toEqual([]);
        expect(screen.input('Balance').props.editable).toBe(false);
      }

      await retryAll(screen);
      expect(screen.texts()).toEqual(expect.arrayContaining(form.shown));
      expect(await everything()).toEqual(saved);
    },
  );

  it.each(both)(
    '%s says that only the balance is missing when its write fails',
    async (_name, form) => {
      const screen = await openAndFill(form);
      failWriteNumber(2);
      await screen.press('Guardar cuenta');

      expect(alerts()).toEqual([BALANCE_NOT_SAVED]);
      expect(await everything()).toEqual({ ...data, accounts: form.accounts });
      await pressAlert('OK');
      expect(screen.goBack).toHaveBeenCalledTimes(1);
    },
  );

  it.each(both)(
    '%s saves nothing when writing the account fails',
    async (_name, form) => {
      const screen = await openAndFill(form);
      failWriteNumber(1);
      await screen.press('Guardar cuenta');

      expect(alerts()).toEqual([
        ['Error', expect.stringMatching(/^No se pudo/)],
      ]);
      expect(await everything()).toEqual(data);
      expect(screen.goBack).not.toHaveBeenCalled();
      expect(screen.input('Balance').props.value).toBe(form.balance);
    },
  );
});

describe('deleting an account with the movements list behind', () => {
  it.each(['accounts', 'adjustments', 'accounts and adjustments'])(
    'does not break the list when reading back fails: %s',
    async (lists) => {
      const operation = operations['deleting an account'];
      const screen = await start(operation);
      expect(screen.texts()).toContain('100.00€');
      breakReadsOnceWritten(...lists.split(' and '));
      await operation.submit(screen);

      expect(alerts()).toEqual([['Éxito', 'Cuenta eliminada correctamente']]);
      expect(screen.has(RETRY)).toBe(true);

      await retryAll(screen);
      expect(screen.texts()).toEqual(
        expect.arrayContaining(['57.00€', '70.00€', '-10.00€']),
      );
      expect(screen.texts()).not.toContain('100.00€');
    },
  );
});

it('reads the accounts again even if reading the adjustments fails', async () => {
  const screen = await openScreen(
    AccountFormScreen,
    { account: card },
    AccountsScreen,
  );
  breakReadsOnceWritten('adjustments');
  await operations['deleting an account'].submit(screen);

  await retryAll(screen);
  const list = screen.root.findByType(AccountsScreen).findByType(FlatList);
  expect(list.props.data).toEqual([cash]);
});

describe('pressing twice', () => {
  it('saves a single transfer', async () => {
    const operation = operations['creating a transfer'];
    const screen = await start(operation);
    await screen.pressWithoutWaiting('Agregar', 'Agregar');

    expect(await everything()).toEqual({ ...data, ...operation.result });
    expect(countWrites()).toBe(1);
    expect(screen.goBack).toHaveBeenCalledTimes(1);
  });

  // The screen can still be pressed while it closes.
  it.each([
    ['creating a transaction', 'Guardar'],
    ['creating a transfer', 'Agregar'],
  ])('%s cannot be repeated once it is saved', async (name, button) => {
    const screen = await start(operations[name]);
    await operations[name].submit(screen);
    expect(screen.goBack).toHaveBeenCalledTimes(1);

    await expect(screen.press(button)).rejects.toThrow('is disabled');
    expect(countWrites()).toBe(1);
  });

  it('can update another transaction after the first', async () => {
    const screen = await openDetail();
    await screen.type(AMOUNT, '12,5');
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    await screen.press('Casa-3.00€');
    await screen.type(AMOUNT, '4');
    await screen.press('ACTUALIZAR TRANSACCIÓN');

    expect((await stored('transactions')).map(({ amount }) => amount)).toEqual([
      12.5, 4,
    ]);
  });

  it('does nothing in the detail once it is closing', async () => {
    const screen = await openDetail();
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    expect(isDetailOpen(screen)).toBe(false);
    const writesBefore = countWrites();

    // iOS keeps drawing the buttons until the window is out of the screen.
    const window = screen.root
      .findByType(TransactionDetailModal)
      .findByType(MovementDetailModal);
    await settle(window.props.onUpdate);
    await settle(window.props.onDelete);
    expect(countWrites()).toBe(writesBefore);
    expect(alerts()).toEqual([]);
  });

  it('disables the button while the transfer is being saved', async () => {
    const operation = operations['creating a transfer'];
    const screen = await start(operation);
    // Saving reads the transfers once; the second read refreshes the screen.
    const release = holdReadNumber('transfers', 2);
    await screen.pressWithoutWaiting('Agregar');

    await expect(screen.press('Agregar')).rejects.toThrow('is disabled');
    await settle(release);
    expect(countWrites()).toBe(1);
  });

  // Reads of the accounts once the form is open: the check of the name, the
  // write itself, and reading them back.
  it.each([
    ['writing', 2],
    ['reading back', 3],
  ])('disables both buttons of an account while %s', async (_step, number) => {
    const params = { account: card };
    const screen = await openScreen(AccountFormScreen, params, AccountsScreen);
    await screen.type('Balance', '150');
    const release = holdReadNumber('accounts', number);
    await screen.pressWithoutWaiting('Guardar cuenta');
    for (const button of ['Guardar cuenta', 'Eliminar cuenta']) {
      await expect(screen.press(button)).rejects.toThrow('is disabled');
    }

    await settle(release);
    expect(alerts()).toEqual([['Éxito', 'Cuenta actualizada correctamente']]);
    expect(await stored('adjustments')).toEqual([
      ...adjustments,
      { id: newId, accountId: 'a1', amount: 50, date: expect.any(Number) },
    ]);
    expect(screen.has('Tarjeta150.00 €')).toBe(true);
  });

  it('does not undo a deletion by updating at the same time', async () => {
    const screen = await openDetail();
    await screen.pressWithoutWaiting(
      'Eliminar transacción',
      'ACTUALIZAR TRANSACCIÓN',
    );
    await pressAlert('Eliminar');

    expect(await stored('transactions')).toEqual([bill]);
    expect(countWrites()).toBe(1);
    expect(alerts()).toEqual([]);
  });
});

it('does not close another transaction opened while saving the first', async () => {
  const screen = await openDetail();
  const release = holdReadNumber('transactions', 2);
  await screen.type(AMOUNT, '12,5');
  await screen.pressWithoutWaiting('ACTUALIZAR TRANSACCIÓN');

  const detail = () => screen.root.findByType(TransactionDetailModal);
  await settle(() => detail().props.onClose());
  await screen.press('Casa-3.00€');
  await settle(release);

  expect(isDetailOpen(screen)).toBe(true);
  expect(detail().props.transaction.id).toBe('t2');
  expect((await stored('transactions'))[0].amount).toBe(12.5);
});
