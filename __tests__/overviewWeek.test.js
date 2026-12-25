import { useState } from 'react';
import { Pressable } from 'react-native';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import {
  breakReadsOnceWritten,
  repairReads,
  resetStorage,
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

const CATEGORIES = { GASTOS: 'Comida', INGRESOS: 'Nómina' };
const TYPES = Object.keys(CATEGORIES);
const EMPTY = 'No hay datos para mostrar.';
const PREV = 'Periodo anterior';
const NEXT = 'Periodo siguiente';

const THIS_WEEK = '21/12/2026 - 27/12/2026';
const LAST_WEEK = '14/12/2026 - 20/12/2026';

// Each amount is a different power of two, so a total tells which ones it adds.
const AROUND_THIS_WEEK = {
  '2026-12-13T23:59': 1,
  '2026-12-14T00:00': 2,
  '2026-12-17T19:00': 4,
  '2026-12-20T23:59': 8,
  '2026-12-21T00:00': 16,
  '2026-12-24T19:00': 32,
  '2026-12-25T12:00': 64,
  '2026-12-27T23:59': 128,
  '2026-12-28T00:00': 256,
};
const LAST_WEEK_TOTAL = 2 + 4 + 8;
const THIS_WEEK_TOTAL = 16 + 32 + 64 + 128;

const euros = (amount) => `${amount.toFixed(2)}€`;

// Local times, stored in UTC as the app does. The other type has the same dates
// with an amount that would show if they were mixed.
const store = (type, amounts) =>
  resetStorage({
    accounts: [{ id: 'a1', name: 'Tarjeta' }],
    categories: TYPES.map((each) => ({
      id: each,
      name: CATEGORIES[each],
      type: each,
      color: '#ff0000',
      icon: 'cart',
    })),
    transactions: Object.entries(amounts).flatMap(([time, amount]) =>
      TYPES.map((each) => ({
        id: `${each} ${time}`,
        type: each,
        amount: each === type ? amount : 10000,
        category: each,
        account: 'a1',
        date: new Date(time).toISOString(),
      })),
    ),
    transfers: [],
    adjustments: [],
  });

// Only the date is fake: the screens still load with real promises.
const setNow = (time) =>
  jest.useFakeTimers({
    now: new Date(time),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });

// The form takes the date when it opens, which is after the summary.
function FormOpenedLater(props) {
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) return <AddExpenseScreen {...props} />;
  return (
    <Pressable
      accessibilityLabel="Abrir formulario"
      onPress={() => setIsOpen(true)}
    />
  );
}

const open = async (type, period = 'WEEK', ...others) => {
  const screen = await openScreen(OverviewScreen, { period }, ...others);
  await screen.pressInAll(type);
  return screen;
};

// What the summary shows: the title between the arrows and, below them, the
// only category there is of each type.
const shown = (screen) => {
  const texts = screen.texts();
  const next = texts.indexOf('>');
  const title = texts[next - 1];
  if (texts[next + 1] === EMPTY) return { title, total: EMPTY };
  return { title, category: texts[next + 1], total: texts[next + 2] };
};

const addMovement = async (screen, type) => {
  await screen.press('Abrir formulario');
  await screen.pressInAll(type);
  await screen.press('4');
  await screen.press(CATEGORIES[type]);
  await screen.press('Selecciona cuenta');
  await screen.press('Tarjeta');
  await screen.press('Guardar');
};

beforeEach(() => setNow('2026-12-24T18:00'));
afterEach(async () => {
  await closeScreens();
  jest.useRealTimers();
});

describe.each(TYPES)('the week summary of %s', (type) => {
  const category = CATEGORIES[type];
  const week = (title, amount) => ({ title, category, total: euros(amount) });

  it('adds from Monday 00:00 to Sunday 23:59, future days included', async () => {
    await store(type, AROUND_THIS_WEEK);
    const screen = await open(type);
    expect(shown(screen)).toEqual(week(THIS_WEEK, THIS_WEEK_TOTAL));
  });

  it('goes to the week before and back', async () => {
    await store(type, AROUND_THIS_WEEK);
    const screen = await open(type);
    await screen.press(PREV);
    expect(shown(screen)).toEqual(week(LAST_WEEK, LAST_WEEK_TOTAL));
    await screen.press(NEXT);
    expect(shown(screen)).toEqual(week(THIS_WEEK, THIS_WEEK_TOTAL));
  });

  it('puts each movement in one week only', async () => {
    await store(type, AROUND_THIS_WEEK);
    const screen = await open(type);
    await screen.press(NEXT);
    const totals = [shown(screen).total];
    for (let i = 0; i < 3; i++) {
      await screen.press(PREV);
      totals.push(shown(screen).total);
    }
    expect(totals).toEqual(
      [256, THIS_WEEK_TOTAL, LAST_WEEK_TOTAL, 1].map(euros),
    );
  });

  it.each(['2026-12-21T00:00', '2026-12-27T23:59'])(
    'adds the same when opened at %s',
    async (time) => {
      setNow(time);
      await store(type, AROUND_THIS_WEEK);
      const screen = await open(type);
      expect(shown(screen)).toEqual(week(THIS_WEEK, THIS_WEEK_TOTAL));
    },
  );

  it('adds both years in the week between them', async () => {
    setNow('2026-12-30T18:00');
    await store(type, {
      '2026-12-27T23:59': 1,
      '2026-12-28T00:00': 2,
      '2026-12-31T23:59': 4,
      '2027-01-01T00:00': 8,
      '2027-01-03T23:59': 16,
      '2027-01-04T00:00': 32,
    });
    const screen = await open(type);
    expect(shown(screen)).toEqual(
      week('28/12/2026 - 03/01/2027', 2 + 4 + 8 + 16),
    );
  });

  it('adds the whole Sunday when the clocks change', async () => {
    setNow('2026-10-22T18:00');
    // Without a clock change this would prove nothing.
    expect(new Date('2026-10-25T00:00').getTimezoneOffset()).toBe(-120);
    expect(new Date('2026-10-26T00:00').getTimezoneOffset()).toBe(-60);

    await store(type, {
      '2026-10-18T23:59': 1,
      '2026-10-19T00:00': 2,
      '2026-10-25T00:00': 4,
      '2026-10-25T23:59': 8,
      '2026-10-26T00:00': 16,
    });
    const screen = await open(type);
    expect(shown(screen)).toEqual(week('19/10/2026 - 25/10/2026', 2 + 4 + 8));
  });

  it('shows a movement added while it was open', async () => {
    await store(type, {});
    const screen = await open(type, 'WEEK', FormOpenedLater);
    expect(shown(screen)).toEqual({ title: THIS_WEEK, total: EMPTY });

    setNow('2026-12-24T18:05');
    await addMovement(screen, type);
    expect(shown(screen)).toEqual(week(THIS_WEEK, 4));
  });

  it('keeps the week and shows its movements after retrying', async () => {
    await store(type, AROUND_THIS_WEEK);
    setNow('2026-12-20T20:00');
    const screen = await open(type, 'WEEK', FormOpenedLater);
    setNow('2026-12-20T20:05');

    breakReadsOnceWritten('transactions');
    await addMovement(screen, type);
    expect(screen.has('Reintentar')).toBe(true);

    // If retrying took the date again, it would show another week.
    setNow('2026-12-24T18:00');
    repairReads();
    await screen.press('Reintentar');
    expect(shown(screen)).toEqual(week(LAST_WEEK, LAST_WEEK_TOTAL + 4));
  });

  it.each([
    ['DAY', 'jueves, 24/12/2026', 2 + 4],
    ['MONTH', 'diciembre 2026', 2 + 4 + 8 + 16 + 32],
    ['YEAR', '2026', 1 + 2 + 4 + 8 + 16 + 32],
  ])('adds the whole %s', async (period, title, amount) => {
    await store(type, {
      '2025-12-31T23:59': 128,
      '2026-01-01T00:00': 1,
      '2026-12-24T00:00': 2,
      '2026-12-24T23:59': 4,
      '2026-12-01T00:00': 8,
      '2026-12-25T00:00': 16,
      '2026-12-31T23:59': 32,
      '2027-01-01T00:00': 64,
    });
    const screen = await open(type, period);
    expect(shown(screen)).toEqual(week(title, amount));
  });
});
