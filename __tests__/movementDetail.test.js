import { Alert, Modal, Pressable } from 'react-native';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import AdjustmentDetailModal from '../ui/features/transactions/components/AdjustmentDetailModal';
import MovementDetailModal from '../ui/features/transactions/components/MovementDetailModal';
import TransactionDetailModal from '../ui/features/transactions/components/TransactionDetailModal';
import TransferDetailModal from '../ui/features/transactions/components/TransferDetailModal';
import AdjustmentRow from '../ui/features/transactions/components/AdjustmentRow';
import TransferRow from '../ui/features/transactions/components/TransferRow';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import DateSelector from '../ui/components/DateSelector';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReadsOnceWritten,
  countWrites,
  failWriteNumber,
  holdReadNumber,
  holdWriteNumber,
  repairReads,
  resetStorage,
  stopFailingWrites,
  stored,
  storedText,
} from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// The example of issue #58: Tarjeta 70 €, Efectivo 50 €, total 120 €.
const DATE = '2025-03-04T10:20:30.456Z';
const adjustment = {
  id: 'j1',
  accountId: 'a1',
  amount: 100,
  date: 1741083630456,
};
// It replaced a transfer of a deleted account, so its date is a text.
const cashAdjustment = { id: 'j2', accountId: 'a2', amount: 20, date: DATE };
const transfer = {
  id: 'f1',
  fromAccountId: 'a1',
  toAccountId: 'a2',
  amount: 30,
  date: DATE,
  note: 'cena',
};
const expense = {
  id: 't1',
  amount: 10,
  type: 'GASTOS',
  category: 'c1',
  account: 'a2',
  date: DATE,
  note: 'pan',
};
const example = {
  accounts: [
    { id: 'a1', name: 'Tarjeta' },
    { id: 'a2', name: 'Efectivo' },
  ],
  categories: [
    { id: 'c1', name: 'Comida', type: 'GASTOS', color: '#f00', icon: 'cart' },
  ],
  transactions: [],
  transfers: [transfer],
  adjustments: [adjustment, cashAdjustment],
};

const kinds = {
  transfer: {
    Detail: TransferDetailModal,
    Row: TransferRow,
    list: 'transfers',
    movement: transfer,
    row: (amount) => `Efectivo↳ Tarjeta${amount}€`,
    field: 'Cantidad (€)',
    update: 'ACTUALIZAR TRANSFERENCIA',
    trash: 'Eliminar transferencia',
    notUpdated: 'No se pudo actualizar la transferencia.',
    notDeleted: 'No se pudo eliminar la transferencia.',
  },
  adjustment: {
    Detail: AdjustmentDetailModal,
    Row: AdjustmentRow,
    list: 'adjustments',
    movement: adjustment,
    row: (amount) => `Tarjeta${amount}€`,
    field: 'Importe del ajuste (€)',
    update: 'ACTUALIZAR AJUSTE',
    trash: 'Eliminar ajuste',
    notUpdated: 'No se pudo actualizar el ajuste.',
    notDeleted: 'No se pudo eliminar el ajuste.',
  },
  transaction: {
    Detail: TransactionDetailModal,
    list: 'transactions',
    movement: expense,
    row: (amount) => `Comida-${amount}€`,
    field: 'Cantidad (€)',
    update: 'ACTUALIZAR TRANSACCIÓN',
    trash: 'Eliminar transacción',
    notUpdated: 'No se pudo actualizar la transacción.',
    notDeleted: 'No se pudo eliminar la transacción.',
  },
};
const { transfer: ofTransfer, adjustment: ofAdjustment } = kinds;
const all = Object.entries(kinds);
const newOnes = [
  ['transfer', ofTransfer],
  ['adjustment', ofAdjustment],
];

const SAVED_NOT_LOADED =
  'El cambio se ha guardado, pero no se han podido cargar los datos. Pulsa Reintentar para verlos';
const INVALID = 'Por favor ingresa una cantidad válida.';

const realAlert = globalThis.alert;
let warnings;

// Two movements with the same data, to tell them apart only by their id.
const withTwin = ({ list, movement }) => ({
  ...example,
  [list]: [
    movement,
    { ...movement, id: 'twin' },
    ...(list === 'adjustments' ? [cashAdjustment] : []),
  ],
});
const open = async (data = example) => {
  await resetStorage(data);
  return openScreen(TransactionsScreen, {}, AccountsScreen);
};
const openRow = async (kind, data = withTwin(kind)) => {
  const screen = await open(data);
  await pressRow(screen, kind, 0);
  return screen;
};
const rowsOf = (screen, { row }, amount) => {
  const label = row((amount ?? 0).toFixed(2));
  const list = screen.root.findByType(TransactionsScreen);
  const text = (node) =>
    typeof node === 'string'
      ? node.replace(/\p{Co}/gu, '')
      : node.children.map(text).join('');
  return list
    .findAllByType(Pressable)
    .filter((button) => text(button) === label);
};
const pressRow = (screen, kind, index, amount = kind.movement.amount) => {
  const pressables = rowsOf(screen, kind, amount);
  expect(pressables.length).toBeGreaterThan(index);
  return settle(pressables[index].props.onPress);
};
const detailOf = (screen, { Detail }) => screen.root.findByType(Detail);
const isOpen = (screen, kind) => detailOf(screen, kind).props.isVisible;
const amountIn = (screen, { field }) => screen.input(field).props.value;
const picked = (screen, testID) =>
  screen.root.findAll(
    ({ props }) => props.testID === testID && props.onValueChange,
  )[0].props.selectedValue;
const dateIn = (screen, kind) =>
  detailOf(screen, kind).findByType(DateSelector).props;

const lastQuestion = () => {
  const [title, message, buttons, options] = Alert.alert.mock.calls.at(-1);
  const answer = (text) => buttons.find((b) => b.text === text).onPress;
  return {
    title,
    message,
    press: (...texts) => settle(() => texts.forEach((text) => answer(text)())),
    dismiss: () => settle(options.onDismiss),
  };
};
const ask = async (screen, { trash }) => {
  await screen.pressWithoutWaiting(trash);
  return lastQuestion();
};

const expectShown = (screen, { card, cash, total }) => {
  const account = (name, balance) =>
    expect(screen.has(`${name}${balance.toFixed(2)} €`)).toBe(true);
  account('Tarjeta', card);
  account('Efectivo', cash);
  // The header of the list and the total of the accounts
  expect(screen.texts()).toContain(`${total.toFixed(2)}€`);
  expect(screen.texts().join('|')).toContain(`${total.toFixed(2)} €`);
};
const expectStored = async (data) => {
  for (const [key, value] of Object.entries(data)) {
    expect(await storedText(key)).toBe(JSON.stringify(value));
  }
};

beforeEach(() => {
  warnings = [];
  jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_title, message) => warnings.push(message));
  globalThis.alert = (message) => warnings.push(message);
});
afterEach(async () => {
  await closeScreens();
  globalThis.alert = realAlert;
  jest.restoreAllMocks();
});

it('starts from the balances of the example', async () => {
  expectShown(await open(), { card: 70, cash: 50, total: 120 });
});

describe('the detail of a transfer', () => {
  it('shows all its data', async () => {
    const screen = await openRow(ofTransfer, example);
    expect(amountIn(screen, ofTransfer)).toBe('30');
    expect(picked(screen, 'detalle-cuenta-origen')).toBe('a1');
    expect(picked(screen, 'detalle-cuenta-destino')).toBe('a2');
    expect(dateIn(screen, ofTransfer).date).toEqual(new Date(DATE));
    expect(screen.input('Notas').props.value).toBe('cena');
  });

  it('changes the amount', async () => {
    const screen = await openRow(ofTransfer, example);
    await screen.type(ofTransfer.field, '50');
    await screen.press(ofTransfer.update);

    expect(isOpen(screen, ofTransfer)).toBe(false);
    expect(warnings).toEqual([]);
    expectShown(screen, { card: 50, cash: 70, total: 120 });
    expect(rowsOf(screen, ofTransfer, 50)).toHaveLength(1);
    expect(rowsOf(screen, ofTransfer, 30)).toHaveLength(0);
    await expectStored({
      ...example,
      transfers: [{ ...transfer, amount: 50 }],
    });
  });

  it('swaps the accounts', async () => {
    const screen = await openRow(ofTransfer, example);
    await screen.pick('detalle-cuenta-origen', 'a2');
    await screen.pick('detalle-cuenta-destino', 'a1');
    await screen.press(ofTransfer.update);

    expectShown(screen, { card: 130, cash: -10, total: 120 });
    expect(screen.has('Tarjeta↳ Efectivo30.00€')).toBe(true);
    await expectStored({
      ...example,
      transfers: [{ ...transfer, fromAccountId: 'a2', toAccountId: 'a1' }],
    });
  });

  it('changes the note', async () => {
    const screen = await openRow(ofTransfer, example);
    await screen.type('Notas', 'comida');
    await screen.press(ofTransfer.update);
    await expectStored({
      ...example,
      transfers: [{ ...transfer, note: 'comida' }],
    });
  });

  it('deletes it', async () => {
    const screen = await openRow(ofTransfer, example);
    await (await ask(screen, ofTransfer)).press('Eliminar');

    expect(isOpen(screen, ofTransfer)).toBe(false);
    expectShown(screen, { card: 100, cash: 20, total: 120 });
    expect(rowsOf(screen, ofTransfer, 30)).toHaveLength(0);
    await expectStored({ ...example, transfers: [] });
  });

  it.each([
    ['the same account', 'a2', 'a2', /deben ser diferentes/],
    ['no source account', '', 'a2', /dos cuentas válidas/],
    ['no target account', 'a1', '', /dos cuentas válidas/],
    ['no accounts', '', '', /dos cuentas válidas/],
  ])('is not saved with %s', async (_name, from, to, warning) => {
    const screen = await openRow(ofTransfer, example);
    await screen.pick('detalle-cuenta-origen', from);
    await screen.pick('detalle-cuenta-destino', to);
    await screen.press(ofTransfer.update);

    expect(warnings).toEqual([expect.stringMatching(warning)]);
    expect(isOpen(screen, ofTransfer)).toBe(true);
    expect(countWrites()).toBe(0);
  });
});

describe('the detail of an adjustment', () => {
  it('shows all its data, and that it is not the balance', async () => {
    const screen = await openRow(ofAdjustment, example);
    expect(amountIn(screen, ofAdjustment)).toBe('100');
    expect(picked(screen, 'detalle-cuenta-ajuste')).toBe('a1');
    expect(dateIn(screen, ofAdjustment).date).toEqual(new Date(DATE));
    expect(screen.texts()).toContain(
      'Es lo que suma o resta a la cuenta, no su saldo.',
    );
  });

  it.each([
    ['80', 80, 50, 100],
    ['-80', -80, -110, -60],
    ['−80', -80, -110, -60],
  ])('with "%s" adds %d', async (text, amount, card, total) => {
    const screen = await openRow(ofAdjustment, example);
    await screen.type(ofAdjustment.field, text);
    await screen.press(ofAdjustment.update);

    expect(isOpen(screen, ofAdjustment)).toBe(false);
    expect(warnings).toEqual([]);
    expectShown(screen, { card, cash: 50, total });
    expect(rowsOf(screen, ofAdjustment, amount)).toHaveLength(1);
    await expectStored({
      ...example,
      adjustments: [{ ...adjustment, amount }, cashAdjustment],
    });
  });

  it('opens a negative one with its sign', async () => {
    const negative = { ...adjustment, amount: -12.5 };
    const screen = await open({ ...example, adjustments: [negative] });
    await pressRow(screen, ofAdjustment, 0, -12.5);
    expect(amountIn(screen, ofAdjustment)).toBe('-12,5');
  });

  it('moves to another account', async () => {
    const screen = await openRow(ofAdjustment, example);
    await screen.pick('detalle-cuenta-ajuste', 'a2');
    await screen.press(ofAdjustment.update);

    expectShown(screen, { card: -30, cash: 150, total: 120 });
    expect(screen.has('Efectivo100.00€')).toBe(true);
    await expectStored({
      ...example,
      adjustments: [{ ...adjustment, accountId: 'a2' }, cashAdjustment],
    });
  });

  it('deletes it', async () => {
    const screen = await openRow(ofAdjustment, example);
    await (await ask(screen, ofAdjustment)).press('Eliminar');

    expect(isOpen(screen, ofAdjustment)).toBe(false);
    expectShown(screen, { card: -30, cash: 50, total: 20 });
    await expectStored({ ...example, adjustments: [cashAdjustment] });
  });

  it('is not saved without an account', async () => {
    const screen = await openRow(ofAdjustment, example);
    await screen.pick('detalle-cuenta-ajuste', '');
    await screen.press(ofAdjustment.update);
    expect(warnings).toEqual(['Por favor selecciona una cuenta válida.']);
    expect(countWrites()).toBe(0);
  });
});

describe('the amount', () => {
  const AMBIGUOUS = '«1.234» se puede leer de dos formas. Escribe 1234 o 1,23.';
  const ZERO = 'El importe no puede ser 0. Para quitar el ajuste, elimínalo.';

  it.each([
    ['transfer', '1.234,56 €', 1234.56],
    ['transfer', '0,01', 0.01],
    ['adjustment', '1.234,56 €', 1234.56],
    ['adjustment', '-0,01', -0.01],
  ])('of the %s is saved from "%s"', async (name, text, amount) => {
    const kind = kinds[name];
    const screen = await openRow(kind, example);
    await screen.type(kind.field, text);
    await screen.press(kind.update);
    expect(warnings).toEqual([]);
    expect((await stored(kind.list))[0].amount).toBe(amount);
  });

  it.each([
    ['transfer', '0', INVALID],
    ['transfer', '', INVALID],
    ['transfer', '-5', INVALID],
    ['transfer', 'abc', INVALID],
    ['transfer', '1.234', AMBIGUOUS],
    ['adjustment', '0', ZERO],
    ['adjustment', '-0,00', ZERO],
    ['adjustment', '', INVALID],
    ['adjustment', '-', INVALID],
    ['adjustment', '1.234', AMBIGUOUS],
  ])('of the %s is not saved from "%s"', async (name, text, warning) => {
    const kind = kinds[name];
    const screen = await openRow(kind, example);
    await screen.type(kind.field, text);
    await screen.press(kind.update);

    expect(warnings).toEqual([warning]);
    expect(isOpen(screen, kind)).toBe(true);
    expect(amountIn(screen, kind)).toBe(text);
    expect(countWrites()).toBe(0);
  });
});

// What older versions stored, or a deleted account left behind.
describe('an old movement', () => {
  const amountOf = (kind) => (screen) => screen.type(kind.field, '5');
  const cases = [
    ['a transfer of 0 €', ofTransfer, { amount: 0 }, '0', INVALID],
    ['a negative transfer', ofTransfer, { amount: -30 }, '-30', INVALID],
    [
      'a transfer to the same account',
      ofTransfer,
      { fromAccountId: 'a2' },
      '30',
      'La cuenta origen y destino deben ser diferentes',
      (screen) => screen.pick('detalle-cuenta-origen', 'a1'),
    ],
    [
      'a transfer from an account that is gone',
      ofTransfer,
      { fromAccountId: 'gone' },
      '30',
      'Selecciona dos cuentas válidas',
      (screen) => screen.pick('detalle-cuenta-origen', 'a1'),
    ],
    [
      'a transfer to an account that is gone',
      ofTransfer,
      { toAccountId: 'gone' },
      '30',
      'Selecciona dos cuentas válidas',
      (screen) => screen.pick('detalle-cuenta-destino', 'a2'),
    ],
    [
      'an adjustment of 0 €',
      ofAdjustment,
      { amount: 0 },
      '0',
      expect.stringMatching(/no puede ser 0/),
    ],
    [
      'an adjustment that rounds to 0 €',
      ofAdjustment,
      { amount: 0.004 },
      '0',
      expect.stringMatching(/no puede ser 0/),
    ],
    [
      'an adjustment of an account that is gone',
      ofAdjustment,
      { accountId: 'gone' },
      '100',
      'Por favor selecciona una cuenta válida.',
      (screen) => screen.pick('detalle-cuenta-ajuste', 'a1'),
    ],
  ];
  it.each(cases)(
    '%s can be opened, corrected and deleted',
    async (_name, kind, change, text, warning, correct = amountOf(kind)) => {
      const old = { ...kind.movement, ...change };
      const data = { ...example, [kind.list]: [old] };
      const openOld = async () => {
        const screen = await open(data);
        const row = screen.root
          .findByType(TransactionsScreen)
          .findByType(kind.Row);
        await settle(() => row.findByType(Pressable).props.onPress());
        return screen;
      };

      const screen = await openOld();
      expect(amountIn(screen, kind)).toBe(text);
      await screen.press(kind.update);
      expect(warnings).toEqual([warning]);
      expect(countWrites()).toBe(0);
      await expectStored(data);

      await correct(screen);
      await screen.press(kind.update);
      expect(isOpen(screen, kind)).toBe(false);
      expect(countWrites()).toBe(1);

      const again = await openOld();
      await (await ask(again, kind)).press('Eliminar');
      await expectStored({ ...data, [kind.list]: [] });
    },
  );

  it('with more decimals saves what it shows', async () => {
    const old = { ...adjustment, amount: 33.333 };
    const screen = await openRow(
      { ...ofAdjustment, movement: old },
      { ...example, adjustments: [old] },
    );
    expect(amountIn(screen, ofAdjustment)).toBe('33,33');
    await screen.press(ofAdjustment.update);
    await expectStored({
      ...example,
      adjustments: [{ ...old, amount: 33.33 }],
    });
  });
});

describe('the date', () => {
  const NEW_DATE = new Date('2025-05-06T10:20:00.000Z');
  const textAdjustment = { ...adjustment, date: DATE };

  it.each([
    ['of a transfer', ofTransfer, transfer, NEW_DATE.toISOString()],
    ['of a transaction', kinds.transaction, expense, NEW_DATE.toISOString()],
    ['of an adjustment', ofAdjustment, adjustment, NEW_DATE.getTime()],
    [
      'of an adjustment stored as text',
      ofAdjustment,
      textAdjustment,
      NEW_DATE.toISOString(),
    ],
  ])(
    '%s only changes when another is chosen',
    async (_name, kind, item, changed) => {
      const data = { ...example, [kind.list]: [item] };
      const screen = await openRow(kind, data);
      await screen.press(kind.update);
      expect(countWrites()).toBe(1);
      await expectStored(data);

      await pressRow(screen, kind, 0);
      // The day it had gives back the same date.
      await settle(() => dateIn(screen, kind).setDate(new Date(DATE)));
      await screen.press(kind.update);
      await expectStored(data);

      await pressRow(screen, kind, 0);
      await settle(() => dateIn(screen, kind).setDate(NEW_DATE));
      await screen.press(kind.update);
      await expectStored({
        ...data,
        [kind.list]: [{ ...item, date: changed }],
      });
    },
  );

  const top = (screen) =>
    screen.root
      .findAllByType(Modal)
      .filter(({ props }) => props.visible)
      .at(-1).props;
  const FOUR = 'Fecha: Martes, 4 de marzo de 2025';
  const LAST = 'viernes, 28 de febrero de 2025';

  it.each([
    ['a transfer', ofTransfer, transfer, '2025-02-28T10:20:30.456Z'],
    ['a transaction', kinds.transaction, expense, '2025-02-28T10:20:30.456Z'],
    ['an adjustment', ofAdjustment, adjustment, 1740738030456],
    [
      'an adjustment stored as text',
      ofAdjustment,
      textAdjustment,
      '2025-02-28T10:20:30.456Z',
    ],
  ])(
    'the calendar changes only the day of %s, over its detail',
    async (_name, kind, item, changed) => {
      const data = { ...example, [kind.list]: [item] };
      const screen = await openRow(kind, data);
      await screen.type(kind.field, '7');

      await screen.press(FOUR);
      await screen.press('Mes anterior');
      await settle(top(screen).onRequestClose);
      expect(screen.has('Cerrar calendario')).toBe(false);
      await screen.press(FOUR);
      await screen.press('Cerrar calendario');
      expect(isOpen(screen, kind)).toBe(true);
      expect(amountIn(screen, kind)).toBe('7');

      await screen.press(FOUR);
      await screen.press('Mes anterior');
      await screen.press(LAST);
      expect(isOpen(screen, kind)).toBe(true);
      expect(amountIn(screen, kind)).toBe('7');
      expect(countWrites()).toBe(0);

      await screen.press(kind.update);
      await expectStored({
        ...data,
        [kind.list]: [{ ...item, amount: 7, date: changed }],
      });
    },
  );

  // 02:30 for the second time on 26 October 2025.
  it.each([
    ['a transfer', ofTransfer, transfer, '2025-10-26T01:30:00.123Z'],
    ['a transaction', kinds.transaction, expense, '2025-10-26T01:30:00.123Z'],
    ['an adjustment', ofAdjustment, adjustment, 1761442200123],
  ])(
    'choosing the day %s had leaves it as it was',
    async (_name, kind, movement, date) => {
      const data = { ...example, [kind.list]: [{ ...movement, date }] };
      const screen = await openRow(kind, data);
      await screen.press('Fecha: Domingo, 26 de octubre de 2025');
      await screen.press('domingo, 26 de octubre de 2025');
      await screen.press(kind.update);
      expect(countWrites()).toBe(1);
      await expectStored(data);
    },
  );

  it('opens the calendar on the month of each movement', async () => {
    const other = { ...transfer, id: 'f2', date: '2024-02-29T22:59:59.999Z' };
    const data = { ...example, transfers: [transfer, other] };
    const screen = await openRow(ofTransfer, data);
    await screen.press(FOUR);
    await screen.press('Año anterior');
    await screen.press('Cerrar calendario');
    await settle(detailOf(screen, ofTransfer).props.onClose);

    await pressRow(screen, ofTransfer, 1);
    await screen.press('Fecha: Jueves, 29 de febrero de 2024');
    expect(screen.has('jueves, 29 de febrero de 2024')).toBe(true);
  });

  // The same moment, but not the text that toISOString() gives.
  it('keeps the exact text it had', async () => {
    const item = { ...transfer, date: '2025-03-04T11:20:30+01:00' };
    const data = { ...example, transfers: [item] };
    const screen = await openRow(ofTransfer, data);
    await screen.press(ofTransfer.update);
    await expectStored(data);
  });
});

describe.each(all)('deleting from the detail: %s', (_name, kind) => {
  const data = withTwin(kind);
  const without = (id) => ({
    ...data,
    [kind.list]: data[kind.list].filter((item) => item.id !== id),
  });

  it('asks first, and cancelling changes nothing', async () => {
    const screen = await openRow(kind);
    await screen.type(kind.field, '7');
    const question = await ask(screen, kind);
    expect(question.title).toBe(kind.trash);
    expect(question.message).toMatch(
      /^¿Estás seguro .* No se puede deshacer\.$/,
    );
    expect(countWrites()).toBe(0);
    await question.press('Cancelar');

    expect(countWrites()).toBe(0);
    await expectStored(data);
    expect(isOpen(screen, kind)).toBe(true);
    expect(amountIn(screen, kind)).toBe('7');

    await screen.press(kind.update);
    expect((await stored(kind.list))[0].amount).toBe(7);
  });

  it('changes nothing if the question is dismissed', async () => {
    const screen = await openRow(kind);
    await (await ask(screen, kind)).dismiss();
    expect(countWrites()).toBe(0);
    expect(isOpen(screen, kind)).toBe(true);
  });

  it.each([
    [0, kind.movement.id],
    [1, 'twin'],
  ])('deletes only the row %d of two equal ones', async (index, id) => {
    const screen = await open(data);
    await pressRow(screen, kind, index);
    await (await ask(screen, kind)).press('Eliminar');
    await expectStored(without(id));
  });

  it.each([0, 1])(
    'updates only the row %d of two equal ones',
    async (index) => {
      const screen = await open(data);
      await pressRow(screen, kind, index);
      await screen.type(kind.field, '7');
      await screen.press(kind.update);
      const expected = data[kind.list].map((item, i) =>
        i === index ? { ...item, amount: 7 } : item,
      );
      await expectStored({ ...data, [kind.list]: expected });
    },
  );

  it('asks and deletes once when pressed twice', async () => {
    const screen = await openRow(kind);
    await screen.pressWithoutWaiting(kind.trash, kind.trash, kind.update);
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    await expect(screen.press(kind.update)).rejects.toThrow('is disabled');
    await lastQuestion().press('Eliminar', 'Eliminar', 'Cancelar');

    expect(countWrites()).toBe(1);
    await expectStored(without(kind.movement.id));
    expect(warnings).toHaveLength(1);
  });

  it('can be repeated after a failed write, asking again', async () => {
    const screen = await openRow(kind);
    await screen.type(kind.field, '7');
    failWriteNumber(1);
    await (await ask(screen, kind)).press('Eliminar');

    expect(warnings.at(-1)).toBe(kind.notDeleted);
    await expectStored(data);
    expect(isOpen(screen, kind)).toBe(true);
    expect(amountIn(screen, kind)).toBe('7');
    expect(rowsOf(screen, kind, kind.movement.amount)).toHaveLength(2);

    stopFailingWrites();
    Alert.alert.mockClear();
    const question = await ask(screen, kind);
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    await question.press('Eliminar');
    await expectStored(without(kind.movement.id));
    expect(isOpen(screen, kind)).toBe(false);
  });

  it('is saved even if it cannot be read back', async () => {
    const screen = await openRow(kind);
    breakReadsOnceWritten(kind.list);
    await (await ask(screen, kind)).press('Eliminar');
    expect(warnings.at(-1)).toBe(SAVED_NOT_LOADED);
    expect(isOpen(screen, kind)).toBe(false);
    repairReads();
    await expectStored(without(kind.movement.id));
  });

  it('deletes the one it asked about, and leaves the one open', async () => {
    const screen = await openRow(kind);
    const question = await ask(screen, kind);
    await settle(detailOf(screen, kind).props.onClose);
    await pressRow(screen, kind, 1);
    await question.press('Eliminar');

    await expectStored(without(kind.movement.id));
    expect(isOpen(screen, kind)).toBe(true);
  });
});

describe.each(newOnes)('saving from the detail: %s', (_name, kind) => {
  const data = withTwin(kind);
  const changed = {
    ...data,
    [kind.list]: data[kind.list].map((item, i) =>
      i === 0 ? { ...item, amount: 7 } : item,
    ),
  };
  const openAndType = async () => {
    const screen = await openRow(kind);
    await screen.type(kind.field, '7');
    return screen;
  };

  it('saves once when pressed twice', async () => {
    const screen = await openAndType();
    await screen.pressWithoutWaiting(kind.update, kind.update, kind.trash);
    expect(countWrites()).toBe(1);
    expect(warnings).toEqual([]);
    await expectStored(changed);
  });

  it('can be repeated after a failed write', async () => {
    const screen = await openAndType();
    failWriteNumber(1);
    await screen.press(kind.update);
    expect(warnings).toEqual([kind.notUpdated]);
    expect(isOpen(screen, kind)).toBe(true);
    expect(amountIn(screen, kind)).toBe('7');
    await expectStored(data);

    stopFailingWrites();
    await screen.press(kind.update);
    expect(isOpen(screen, kind)).toBe(false);
    await expectStored(changed);
  });

  it('is saved even if it cannot be read back', async () => {
    const screen = await openAndType();
    breakReadsOnceWritten(kind.list);
    await screen.press(kind.update);
    expect(warnings).toEqual([SAVED_NOT_LOADED]);
    expect(isOpen(screen, kind)).toBe(false);
    expect(screen.has('Reintentar')).toBe(true);
    repairReads();
    await expectStored(changed);
  });

  it('does not close until the new data is on the screen', async () => {
    const screen = await openAndType();
    const release = holdReadNumber(kind.list, 2);
    await screen.pressWithoutWaiting(kind.update);
    expect(countWrites()).toBe(1);
    expect(isOpen(screen, kind)).toBe(true);
    await expect(screen.press(kind.trash)).rejects.toThrow('is disabled');

    await settle(release);
    expect(isOpen(screen, kind)).toBe(false);
    expect(rowsOf(screen, kind, 7)).toHaveLength(1);
  });

  it('does not close another one, which waits for its turn', async () => {
    const screen = await openAndType();
    const release = holdWriteNumber(1);
    await screen.pressWithoutWaiting(kind.update);
    await settle(detailOf(screen, kind).props.onClose);
    await pressRow(screen, kind, 1);
    await screen.type(kind.field, '9');
    for (const button of [kind.update, kind.trash]) {
      await expect(screen.press(button)).rejects.toThrow('is disabled');
    }

    await settle(release);
    expect(isOpen(screen, kind)).toBe(true);
    expect(amountIn(screen, kind)).toBe('9');
    await screen.press(kind.update);
    expect((await stored(kind.list)).slice(0, 2)).toEqual([
      { ...kind.movement, amount: 7 },
      { ...kind.movement, id: 'twin', amount: 9 },
    ]);
  });
});

describe.each(all)('closing the detail: %s', (_name, kind) => {
  const { amount } = kind.movement;

  it('forgets what was typed', async () => {
    const screen = await openRow(kind);
    const text = amountIn(screen, kind);
    await screen.type(kind.field, '7');
    await settle(() => dateIn(screen, kind).setDate(new Date(0)));
    await settle(detailOf(screen, kind).props.onClose);
    expect(countWrites()).toBe(0);

    for (const index of [0, 1]) {
      await pressRow(screen, kind, index);
      expect(amountIn(screen, kind)).toBe(text);
      expect(dateIn(screen, kind).date).toEqual(new Date(DATE));
      await screen.type(kind.field, '8');
      await settle(detailOf(screen, kind).props.onClose);
    }
    expect(rowsOf(screen, kind, amount)).toHaveLength(2);
  });

  it.each([
    [
      'the back button of Android',
      (screen) =>
        settle(
          screen.root.findAllByType(Modal).find(({ props }) => props.visible)
            .props.onRequestClose,
        ),
    ],
    ['a touch outside', (screen) => screen.press('Cerrar')],
  ])('is what %s does, without saving', async (_way, close) => {
    const screen = await openRow(kind);
    await screen.type(kind.field, '7');
    await close(screen);
    expect(isOpen(screen, kind)).toBe(false);
    expect(countWrites()).toBe(0);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('is not needed before the list is unmounted', async () => {
    const screen = await openRow(kind);
    expect(isOpen(screen, kind)).toBe(true);
    await screen.unmount();
    expect(screen.toJSON()).toBeNull();
  });

  it('leaves its buttons without effect while it closes', async () => {
    const screen = await openRow(kind);
    await settle(detailOf(screen, kind).props.onClose);
    // iOS keeps drawing the buttons until the window is out of the screen.
    const window = detailOf(screen, kind).findByType(MovementDetailModal);
    await settle(window.props.onUpdate);
    await settle(window.props.onDelete);
    expect(countWrites()).toBe(0);
    expect(warnings).toEqual([]);
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

it('saves an adjustment while a transfer is still being saved', async () => {
  const screen = await openRow(ofTransfer, example);
  await screen.type(ofTransfer.field, '50');
  const release = holdWriteNumber(1);
  await screen.pressWithoutWaiting(ofTransfer.update);
  await settle(detailOf(screen, ofTransfer).props.onClose);

  await pressRow(screen, ofAdjustment, 0);
  await screen.type(ofAdjustment.field, '80');
  await screen.press(ofAdjustment.update);
  await settle(release);

  expectShown(screen, { card: 30, cash: 70, total: 100 });
  await expectStored({
    ...example,
    transfers: [{ ...transfer, amount: 50 }],
    adjustments: [{ ...adjustment, amount: 80 }, cashAdjustment],
  });
});
