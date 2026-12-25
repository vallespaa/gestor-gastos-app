import { Alert } from 'react-native';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import { countWrites, resetStorage, stored } from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const expense = {
  id: 't1',
  amount: 10,
  type: 'GASTOS',
  category: 'c1',
  account: 'a2',
  date: new Date().toISOString(),
  note: '',
};
const adjust = (...amounts) =>
  amounts.map((amount, i) => ({
    id: `j${i}`,
    accountId: 'a1',
    amount,
    date: 1,
  }));
// Tarjeta has 100 €
const data = {
  accounts: [card, cash],
  categories: [
    {
      id: 'c1',
      name: 'Comida',
      type: 'GASTOS',
      color: '#ff0000',
      icon: 'cart',
    },
  ],
  transactions: [expense],
  transfers: [],
  adjustments: adjust(100),
};
const NAME = 'Ej: Cuenta corriente, Ahorros...';
const BALANCE = 'Balance';
const AMOUNT = 'Cantidad (€)';

const openBalance = () => openScreen(AccountFormScreen, { account: card });
const openTransfer = async () => {
  const screen = await openScreen(TransferFormScreen);
  await screen.pick('cuenta-origen', 'a1');
  await screen.pick('cuenta-destino', 'a2');
  return screen;
};
const openDetail = async (row = 'Comida-10.00€') => {
  const screen = await openScreen(TransactionsScreen);
  await screen.press(row);
  return screen;
};

// Each field: how to open its screen and save, and the amount that is stored.
const fields = {
  balance: {
    open: openBalance,
    input: BALANCE,
    save: 'Guardar cuenta',
    saved: async () => {
      const amounts = (await stored('adjustments')).map((a) => a.amount);
      return Number(amounts.reduce((sum, a) => sum + a, 0).toFixed(2));
    },
    invalid: 'El balance no es un número válido',
  },
  transfer: {
    open: openTransfer,
    input: AMOUNT,
    save: 'Agregar',
    saved: async () => (await stored('transfers')).at(-1)?.amount,
    invalid: 'Por favor ingresa una cantidad válida.',
  },
  detail: {
    open: openDetail,
    input: AMOUNT,
    save: 'ACTUALIZAR TRANSACCIÓN',
    saved: async () => (await stored('transactions'))[0].amount,
    invalid: 'Por favor ingresa una cantidad válida.',
  },
};
const FIELDS = Object.keys(fields);

const realAlert = globalThis.alert;
let warnings;

beforeEach(async () => {
  warnings = [];
  jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, message) => warnings.push(message));
  globalThis.alert = (message) => warnings.push(message);
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  globalThis.alert = realAlert;
  jest.restoreAllMocks();
});

const expectNothingSaved = async (screen) => {
  expect(countWrites()).toBe(0);
  for (const key of ['accounts', 'transactions', 'transfers', 'adjustments']) {
    expect(await stored(key)).toEqual(data[key]);
  }
  expect(screen.goBack).not.toHaveBeenCalled();
};

describe.each(FIELDS)('the amount of the %s', (name) => {
  const { open, input, save, saved, invalid } = fields[name];

  it.each([
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1.234.567', 1234567],
    ['1.234,56 €', 1234.56],
  ])('is saved from "%s"', async (text, amount) => {
    const screen = await open();
    await screen.type(input, text);
    expect(screen.input(input).props.value).toBe(text);
    await screen.press(save);
    expect(await saved()).toBe(amount);
  });

  it.each([
    ['1.234', '«1.234» se puede leer de dos formas. Escribe 1234 o 1,23.'],
    ['1234,567', 'Escribe el importe con dos decimales como mucho.'],
    ['12abc34', invalid],
    ['1234,56-', invalid],
    ['99999999999999999,99', 'El importe es demasiado grande.'],
  ])('is not saved from "%s", and says why', async (text, warning) => {
    const screen = await open();
    await screen.type(input, text);
    expect(warnings).toEqual([]);

    await screen.press(save);
    expect(warnings).toEqual([warning]);
    expect(screen.input(input).props.value).toBe(text);
    await expectNothingSaved(screen);
  });
});

describe.each(['transfer', 'detail'])('the amount of the %s', (name) => {
  const { open, input, save, invalid } = fields[name];

  it.each(['', '0', '0,00', '-5', '−5', '+5'])(
    'is refused when it is "%s"',
    async (text) => {
      const screen = await open();
      await screen.type(input, text);
      await screen.press(save);
      expect(warnings).toEqual([invalid]);
      await expectNothingSaved(screen);
    },
  );
});

describe('the balance', () => {
  const { save, saved, invalid } = fields.balance;
  const preview = (screen) =>
    screen.texts().find((text) => /^-?[\d.]+ €$|^—$|NaN/.test(text));

  it.each([
    ['-1.234,56', -1234.56],
    ['−1.234,56', -1234.56],
    ['+5', 5],
    ['', 0],
    ['  ', 0],
    ['-1.234.567.890,12', -1234567890.12],
  ])('is saved from "%s"', async (text, amount) => {
    const screen = await openBalance();
    await screen.type(BALANCE, text);
    await screen.press(save);
    expect(warnings).toEqual(['Cuenta actualizada correctamente']);
    expect(await saved()).toBe(amount);
  });

  it.each(['-', '+', '.', 'abc', '12-5'])(
    'is not saved from "%s", nor is the name',
    async (text) => {
      const screen = await openBalance();
      await screen.type(NAME, 'Banco');
      await screen.type(BALANCE, text);
      expect(preview(screen)).toBe('—');

      await screen.press(save);
      expect(warnings).toEqual([invalid]);
      expect(screen.input(NAME).props.value).toBe('Banco');
      expect(screen.input(BALANCE).props.value).toBe(text);
      await expectNothingSaved(screen);
    },
  );

  it('does not limit the length of the text', async () => {
    const screen = await openBalance();
    expect(screen.input(BALANCE).props.maxLength).toBeUndefined();
  });

  it('is the same typed key by key', async () => {
    const screen = await openBalance();
    await screen.type(BALANCE, '');
    for (const key of '1.234,56') {
      await screen.type(BALANCE, screen.input(BALANCE).props.value + key);
    }
    expect(screen.input(BALANCE).props.value).toBe('1.234,56');
    await screen.press(save);
    expect(await saved()).toBe(1234.56);
  });

  it('is previewed as it will be saved', async () => {
    const screen = await openBalance();
    expect(preview(screen)).toBe('100.00 €');
    await screen.type(BALANCE, '1.234,56');
    expect(preview(screen)).toBe('1234.56 €');
    await screen.type(BALANCE, '1.234');
    expect(preview(screen)).toBe('—');
    await screen.type(BALANCE, '');
    expect(preview(screen)).toBe('0.00 €');
  });

  it.each([
    [[0.1, 0.2, -0.3], '0'],
    [[10.004], '10'],
    [[1.005], '1'],
    // The difference between 0.13 and 0.125 rounds to a cent.
    [[0.125], '0.13'],
    [[99.5], '99.5'],
  ])('of %j opens as "%s" and stays as it was', async (amounts, text) => {
    const adjustments = adjust(...amounts);
    await resetStorage({ ...data, adjustments });
    const screen = await openBalance();
    expect(screen.input(BALANCE).props.value).toBe(text);

    await screen.type(NAME, 'Banco');
    await screen.press(save);
    expect((await stored('accounts'))[0].name).toBe('Banco');
    expect(await stored('adjustments')).toEqual(adjustments);
  });

  // Subtracting and adding large balances can give one cent more. The maximum
  // must refuse the amounts with which that happens.
  it.each([
    ['999999999999,96', -999999999999.88, 999999999999.96],
    ['9999999999999,96', -9999999999999.88, -9999999999999.88],
  ])('typed as "%s" does not gain a cent', async (text, before, after) => {
    await resetStorage({ ...data, adjustments: adjust(before) });
    const screen = await openBalance();
    await screen.type(BALANCE, text);
    await screen.press(save);
    expect(await saved()).toBe(after);
  });

  it('of a new account can be pasted after the initial 0', async () => {
    const screen = await openScreen(AccountFormScreen);
    expect(screen.input(BALANCE).props.value).toBe('0');
    await screen.type(NAME, 'Ahorro');
    await screen.type(BALANCE, '01.234,56');
    await screen.press(save);
    expect((await stored('adjustments')).at(-1).amount).toBe(1234.56);
  });
});

describe('the detail of an old transaction', () => {
  it.each([
    [3.333333, 'Comida-3.33€', '3,33', 3.33],
    // The list says 1.00: 1.005 is a little less in binary.
    [1.005, 'Comida-1.00€', '1', 1],
  ])('with %d shows what the list says', async (amount, row, text, saved) => {
    await resetStorage({ ...data, transactions: [{ ...expense, amount }] });
    const screen = await openDetail(row);
    expect(screen.input(AMOUNT).props.value).toBe(text);

    await screen.type('Notas', 'cena');
    await screen.press('ACTUALIZAR TRANSACCIÓN');
    expect(warnings).toEqual([]);
    expect((await stored('transactions'))[0]).toMatchObject({
      note: 'cena',
      amount: saved,
    });
  });
});
