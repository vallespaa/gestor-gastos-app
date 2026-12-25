import { useState } from 'react';
import { AppState, Pressable } from 'react-native';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  breakReads,
  holdNextRead,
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

const PREV = 'Periodo anterior';
const NEXT = 'Periodo siguiente';
const PERIODS = ['DAY', 'WEEK', 'MONTH', 'YEAR'];

const THURSDAY = '2026-12-31T18:00';
const MONDAY = '2027-01-04T10:00';
const ON_THURSDAY = {
  DAY: 'jueves, 31/12/2026',
  WEEK: '28/12/2026 - 03/01/2027',
  MONTH: 'diciembre 2026',
  YEAR: '2026',
};
const ON_MONDAY = {
  DAY: 'lunes, 04/01/2027',
  WEEK: '04/01/2027 - 10/01/2027',
  MONTH: 'enero 2027',
  YEAR: '2027',
};

const movement = (type, time, amount) => ({
  id: `${type} ${time}`,
  type,
  amount,
  category: type,
  account: 'a1',
  date: new Date(time).toISOString(),
});
const store = (transactions = []) =>
  resetStorage({
    accounts: [{ id: 'a1', name: 'Tarjeta' }],
    categories: [
      { id: 'GASTOS', name: 'Comida', type: 'GASTOS' },
      { id: 'INGRESOS', name: 'Nómina', type: 'INGRESOS' },
    ].map((category) => ({ ...category, color: '#ff0000', icon: 'cart' })),
    transactions,
    transfers: [],
    adjustments: [],
  });

// The timers of the screens are fake too, but not what promises need.
const NOT_FAKE = [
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
];

// Time passes with the app stopped: the clock moves, but no timer runs.
const sleepUntil = (time) => jest.setSystemTime(new Date(time));
// Time passes with the app in view.
const waitUntil = (time) =>
  settle(() => jest.advanceTimersByTime(new Date(time) - new Date()));

const appListeners = new Set();
const setAppState = (state) =>
  settle(() => [...appListeners].forEach((listener) => listener(state)));

const WAYS = {
  'coming back from another screen': async (screen, time) => {
    await screen.focusOnly(null);
    await waitUntil(time);
    await screen.focusOnly(0);
  },
  'coming back to the app': async (_screen, time) => {
    await setAppState('background');
    sleepUntil(time);
    await setAppState('active');
  },
  'waiting in view': (_screen, time) => waitUntil(time),
};
const EACH_WAY = Object.entries(WAYS);

const open = (period, ...others) =>
  openScreen(OverviewScreen, { period }, ...others);

const summaryOf = (period) =>
  function Summary(props) {
    return <OverviewScreen {...props} route={{ params: { period } }} />;
  };

// The title of each open summary, which is between the arrows.
const titles = (screen) =>
  screen.texts().filter((_text, i, texts) => texts[i - 1] === '<');
const title = (screen) => titles(screen)[0];

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(THURSDAY), doNotFake: NOT_FAKE });
  appListeners.clear();
  AppState.addEventListener.mockImplementation((type, listener) => {
    expect(type).toBe('change');
    appListeners.add(listener);
    return { remove: () => appListeners.delete(listener) };
  });
  await store();
});
afterEach(async () => {
  await closeScreens();
  jest.useRealTimers();
});

describe.each(EACH_WAY)('%s', (_way, goTo) => {
  it.each(PERIODS)('moves the %s of today to the new one', async (period) => {
    const screen = await open(period);
    expect(title(screen)).toBe(ON_THURSDAY[period]);
    await goTo(screen, MONDAY);
    expect(title(screen)).toBe(ON_MONDAY[period]);
  });

  it('keeps a week that has not ended, with its amounts', async () => {
    await store([
      movement('GASTOS', '2026-12-27T23:59', 1),
      movement('GASTOS', '2026-12-28T00:00', 2),
      movement('GASTOS', '2027-01-03T23:59', 4),
      movement('GASTOS', '2027-01-04T00:00', 8),
    ]);
    const screen = await open('WEEK');
    const before = screen.texts();
    expect(before).toContain('6.00€');
    await goTo(screen, '2027-01-01T10:00');
    expect(screen.texts()).toEqual(before);
    await goTo(screen, '2027-01-03T23:59');
    expect(screen.texts()).toEqual(before);
    await goTo(screen, '2027-01-04T00:00');
    expect(title(screen)).toBe(ON_MONDAY.WEEK);
    expect(screen.texts()).toContain('8.00€');
  });

  // The arrows are used after the notices were set, without leaving.
  it.each(PERIODS)(
    'keeps another %s chosen with the arrows',
    async (period) => {
      for (const arrow of [PREV, NEXT]) {
        sleepUntil(THURSDAY);
        const screen = await open(period);
        // Far enough for the day not to come before Monday.
        for (let i = 0; i < 5; i++) await screen.press(arrow);
        const chosen = title(screen);
        expect(chosen).not.toBe(ON_THURSDAY[period]);
        await goTo(screen, MONDAY);
        expect(title(screen)).toBe(chosen);
        await closeScreens();
      }
    },
  );

  it.each(PERIODS)('moves again after returning to the %s', async (period) => {
    const screen = await open(period);
    await screen.press(PREV);
    await goTo(screen, '2026-12-31T19:00');
    await screen.press(NEXT);
    expect(title(screen)).toBe(ON_THURSDAY[period]);
    await goTo(screen, MONDAY);
    expect(title(screen)).toBe(ON_MONDAY[period]);
  });

  it('moves the month of today reached with another day in it', async () => {
    const screen = await open('MONTH');
    // November has 30 days, so it comes back to December 30.
    await screen.press(PREV);
    await screen.press(NEXT);
    await goTo(screen, MONDAY);
    expect(title(screen)).toBe(ON_MONDAY.MONTH);
  });

  // Each one is seen on a day that is not the one the arrows chose.
  it.each([
    [
      'DAY',
      '2027-01-01',
      'viernes, 01/01/2027',
      '2027-01-02',
      'sábado, 02/01/2027',
    ],
    [
      'WEEK',
      '2027-01-10',
      '04/01/2027 - 10/01/2027',
      '2027-01-11',
      '11/01/2027 - 17/01/2027',
    ],
    ['MONTH', '2027-01-04', 'enero 2027', '2027-02-01', 'febrero 2027'],
    ['YEAR', '2027-03-04', '2027', '2028-01-01', '2028'],
  ])(
    'moves a %s chosen in advance once it was the one of today',
    async (period, seen, chosen, later, expected) => {
      const screen = await open(period);
      await screen.press(NEXT);
      await goTo(screen, `${seen}T10:00`);
      expect(title(screen)).toBe(chosen);
      await goTo(screen, `${later}T10:00`);
      expect(title(screen)).toBe(expected);
    },
  );

  it('keeps the chosen tab', async () => {
    await store([
      movement('GASTOS', MONDAY, 1),
      movement('INGRESOS', MONDAY, 2),
    ]);
    const screen = await open('DAY');
    await screen.pressInAll('INGRESOS');
    await goTo(screen, MONDAY);
    expect(title(screen)).toBe(ON_MONDAY.DAY);
    expect(screen.texts()).toContain('2.00€');
    expect(screen.texts()).not.toContain('Comida');
  });

  it('moves the day even if the month is another one', async () => {
    const screen = await open('MONTH', summaryOf('DAY'));
    await screen.press(PREV);
    await goTo(screen, MONDAY);
    await screen.focusOnly(1);
    expect(titles(screen)).toEqual(['noviembre 2026', ON_MONDAY.DAY]);
  });
});

it('keeps a month chosen in advance if the app was not open in it', async () => {
  const screen = await open('MONTH');
  await screen.press(NEXT);
  await WAYS['coming back to the app'](screen, '2027-02-01T10:00');
  expect(title(screen)).toBe('enero 2027');
});

it('moves two periods if the arrow is pressed twice before it renders', async () => {
  const screen = await open('DAY');
  await screen.pressWithoutWaiting(PREV, PREV);
  expect(title(screen)).toBe('martes, 29/12/2026');
});

// The form takes the date when it opens, which is after the summaries.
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

it('shows an expense added days later in the four summaries', async () => {
  const screen = await open(
    'DAY',
    ...PERIODS.slice(1).map(summaryOf),
    FormOpenedLater,
  );
  const amounts = () => screen.texts().filter((text) => text === '4.00€');
  expect(titles(screen)).toEqual(Object.values(ON_THURSDAY));

  await screen.focusOnly(PERIODS.length);
  await waitUntil(MONDAY);
  await screen.press('Abrir formulario');
  await screen.press('4');
  await screen.press('Comida');
  await screen.press('Selecciona cuenta');
  await screen.press('Tarjeta');
  await screen.press('Guardar');

  for (const i of PERIODS.keys()) {
    await screen.focusOnly(i);
    expect(amounts()).toHaveLength(i + 1);
  }
  expect(titles(screen)).toEqual(Object.values(ON_MONDAY));
});

describe('the timer', () => {
  it('moves the day at 00:00 and not before, each night', async () => {
    const screen = await open('DAY');
    await waitUntil('2026-12-31T23:59:59.999');
    expect(title(screen)).toBe(ON_THURSDAY.DAY);
    await waitUntil('2027-01-01T00:00');
    expect(title(screen)).toBe('viernes, 01/01/2027');
    await waitUntil('2027-01-01T23:59:59.999');
    expect(title(screen)).toBe('viernes, 01/01/2027');
    await waitUntil('2027-01-02T00:00');
    expect(title(screen)).toBe('sábado, 02/01/2027');
  });

  it.each([
    ['2026-10-25', 'domingo, 25/10/2026', 'lunes, 26/10/2026', 25],
    ['2027-03-28', 'domingo, 28/03/2027', 'lunes, 29/03/2027', 23],
  ])('waits a whole %s, when the clocks change', async (day, ...expected) => {
    const [sunday, monday, hours] = expected;
    sleepUntil(`${day}T00:00`);
    const screen = await open('DAY');
    await settle(() => jest.advanceTimersByTime(hours * 3600000 - 1));
    expect(title(screen)).toBe(sunday);
    await settle(() => jest.advanceTimersByTime(1));
    expect(title(screen)).toBe(monday);
  });

  it('does not miss midnight, nor loop, if it runs early', async () => {
    const screen = await open('DAY');
    await waitUntil('2026-12-31T23:59:50');
    sleepUntil('2026-12-31T23:59:49.995');
    const setTimer = jest.spyOn(globalThis, 'setTimeout');

    await settle(() => jest.advanceTimersByTime(10000));
    expect(new Date()).toEqual(new Date('2026-12-31T23:59:59.995'));
    expect(title(screen)).toBe(ON_THURSDAY.DAY);
    expect(setTimer).toHaveBeenCalledTimes(1);

    await settle(() => jest.advanceTimersByTime(5));
    expect(title(screen)).toBe('viernes, 01/01/2027');
    expect(setTimer).toHaveBeenCalledTimes(2);
  });

  it('waits only what is left after coming back to the app', async () => {
    const screen = await open('DAY');
    await WAYS['coming back to the app'](screen, '2026-12-31T23:00');
    await waitUntil('2027-01-01T00:00');
    expect(title(screen)).toBe('viernes, 01/01/2027');
  });

  it('is only one, however many times the app or the screen come back', async () => {
    const screen = await open('DAY');
    expect(jest.getTimerCount()).toBe(1);
    for (let i = 0; i < 3; i++) {
      await setAppState('background');
      await setAppState('active');
      await screen.press(PREV);
      await screen.focusOnly(null);
      await screen.focusOnly(0);
      expect(jest.getTimerCount()).toBe(1);
      expect(appListeners.size).toBe(1);
    }
  });

  it('is removed, like the app listener, out of the screen', async () => {
    const screen = await open('DAY');
    await screen.focusOnly(null);
    expect(jest.getTimerCount()).toBe(0);
    expect(appListeners.size).toBe(0);
    await screen.focusOnly(0);
    await closeScreens();
    expect(jest.getTimerCount()).toBe(0);
    expect(appListeners.size).toBe(0);
  });
});

describe.each(EACH_WAY)('without data, %s', (_way, goTo) => {
  it('shows the new period when it loads', async () => {
    const release = holdNextRead('transactions');
    const screen = await open('DAY');
    expect(screen.texts()).toContain('Cargando…');
    await goTo(screen, MONDAY);
    await settle(release);
    expect(title(screen)).toBe(ON_MONDAY.DAY);
  });

  it('shows the new period after retrying', async () => {
    breakReads('transactions');
    const screen = await open('DAY');
    expect(screen.has('Reintentar')).toBe(true);
    await goTo(screen, MONDAY);
    repairReads();
    await screen.press('Reintentar');
    expect(title(screen)).toBe(ON_MONDAY.DAY);
  });
});
