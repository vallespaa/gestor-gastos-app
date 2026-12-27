import { Alert } from 'react-native';
import DateSelector from '../ui/components/DateSelector';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  holdNextRead,
  repairReads,
  resetStorage,
  stored,
} from './helpers/storageFaults';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const data = {
  accounts: [
    { id: 'a1', name: 'Tarjeta' },
    { id: 'a2', name: 'Efectivo' },
  ],
  categories: [
    {
      id: 'c1',
      name: 'Comida',
      type: 'GASTOS',
      color: '#ff0000',
      icon: 'cart',
    },
  ],
  transactions: [],
  transfers: [],
  adjustments: [],
};
const MOVEMENTS = ['transactions', 'transfers', 'adjustments'];
const LOADING = 'Cargando…';
const FAILED = 'No se han podido cargar los datos.';
const RETRY = 'Reintentar';
const date = new Date('2025-03-04T10:00:00.000Z');

const setDate = (screen) =>
  settle(() => screen.root.findByType(DateSelector).props.setDate(date));

const expense = {
  open: () => openScreen(AddExpenseScreen),
  typeAmount: (screen) => screen.press('4'),
  type: async (screen) => {
    await screen.press('4');
    await setDate(screen);
    await screen.press('Añadir nota');
    await screen.type('Notas', 'Pan');
    await screen.press('Guardar'); // the note
  },
  choose: async (screen) => {
    await screen.press('Comida');
    await screen.press('Selecciona cuenta');
    await screen.press('Tarjeta');
  },
  save: (screen) => screen.press('Guardar'),
  key: 'transactions',
  saved: { amount: 4, category: 'c1', account: 'a1', note: 'Pan' },
};
const transfer = {
  open: () => openScreen(TransferFormScreen),
  typeAmount: (screen) => screen.type('Cantidad (€)', '7,5'),
  type: async (screen) => {
    await screen.type('Cantidad (€)', '7,5');
    await setDate(screen);
    await screen.type('Notas', 'Pan');
  },
  choose: async (screen) => {
    await screen.pick('cuenta-origen', 'a1');
    await screen.pick('cuenta-destino', 'a2');
  },
  save: (screen) => screen.press('Agregar'),
  key: 'transfers',
  saved: { amount: 7.5, fromAccountId: 'a1', toAccountId: 'a2', note: 'Pan' },
};
const cases = [
  ['a transaction', 'accounts', expense],
  ['a transaction', 'categories', expense],
  ['a transfer', 'accounts', transfer],
];

const expectSaved = async ({ key, saved }) =>
  expect(await stored(key)).toEqual([
    expect.objectContaining({ ...saved, date: date.toISOString() }),
  ]);

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

it.each(cases)(
  'adding %s says that the %s are loading, and keeps what was typed',
  async (_name, key, form) => {
    const release = holdNextRead(key);
    const screen = await form.open();
    expect(screen.texts()).toContain(LOADING);
    expect(screen.has(RETRY)).toBe(false);

    await form.type(screen);
    await settle(release);
    expect(screen.texts()).not.toContain(LOADING);
    await form.choose(screen);
    await form.save(screen);
    await expectSaved(form);
  },
);

it.each(cases)(
  'adding %s offers to retry when the %s fail, and keeps what was typed',
  async (_name, key, form) => {
    breakReads(key);
    const screen = await form.open();
    expect(screen.texts()).toContain(FAILED);

    await form.type(screen);
    repairReads();
    await screen.press(RETRY);
    expect(screen.has(RETRY)).toBe(false);
    await form.choose(screen);
    await form.save(screen);
    await expectSaved(form);
  },
);

it.each([
  ['are loading', holdNextRead, LOADING],
  ['failed', breakReads, FAILED],
])(
  'the account selector does not say there are none when they %s',
  async (_case, prepare, notice) => {
    prepare('accounts');
    const screen = await expense.open();
    const before = screen.texts().filter((text) => text === notice).length;
    await screen.press('Selecciona cuenta');

    expect(screen.texts().filter((text) => text === notice)).toHaveLength(
      before + 1,
    );
    expect(screen.texts()).not.toContain('No hay cuentas disponibles');
  },
);

it('the account selector says there are none when there are none', async () => {
  await resetStorage({ ...data, accounts: [] });
  const screen = await expense.open();
  await screen.press('Selecciona cuenta');
  expect(screen.texts()).toContain('No hay cuentas disponibles');
});

it.each(
  [expense, transfer].flatMap((form) =>
    MOVEMENTS.map((broken) => [form.key, broken, form]),
  ),
)(
  'adding to %s works when the %s failed to load',
  async (_key, broken, form) => {
    breakReads(broken);
    const screen = await form.open();
    expect(screen.has(RETRY)).toBe(false);
    await form.type(screen);
    await form.choose(screen);

    repairReads();
    await form.save(screen);
    await expectSaved(form);
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(screen.goBack).toHaveBeenCalledTimes(1);
  },
);

// Both screens start with the moment they were opened.
it.each([
  ['a transaction', expense],
  ['a transfer', transfer],
])('the calendar changes the day of %s, not its time', async (_name, form) => {
  const opened = new Date(2024, 2, 31, 23, 59, 58, 987);
  jest.useFakeTimers({ now: opened, advanceTimers: true });
  try {
    const screen = await form.open();
    await screen.press('Fecha: Hoy');
    await screen.press('Mes anterior');
    await screen.press('jueves, 29 de febrero de 2024');
    await form.typeAmount(screen);
    await form.choose(screen);
    await form.save(screen);

    const [saved] = await stored(form.key);
    expect(saved.date).toBe('2024-02-29T22:59:58.987Z');
    expect(screen.goBack).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
