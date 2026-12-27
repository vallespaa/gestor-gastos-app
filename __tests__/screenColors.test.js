import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet } from 'react-native';
import { CATEGORY_COLORS } from '../shared/constants/constants';
import { LIGHT_COLORS } from '../shared/styles/global';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import { fillStore, SCREENS, WINDOWS } from './helpers/scenes';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-pie-chart', () => () => null);

// A color for each name, so that none can pass for another.
const OTHER_COLORS = Object.fromEntries(
  Object.keys(LIGHT_COLORS).map((name, i) => [name, `#00ff${i + 16}`]),
);

const colorsIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(colorsIn);
  if (!node || typeof node === 'string') return [];
  const { style, ...props } = node.props;
  const own = Object.entries({ ...props, ...StyleSheet.flatten(style) })
    .filter(([name, value]) => /color$/i.test(name) && value !== undefined)
    .map(([, value]) => value);
  return [...own, ...colorsIn(node.children)];
};

beforeEach(fillStore);
afterEach(closeScreens);

// What react-native-modal puts around the backdrop of a detail.
const BACKDROP = 'transparent';

const changesItsColors = async (screen, ...others) => {
  const inTheme = (colors) => {
    const shown = colorsIn(screen.toJSON());
    expect(shown.length).toBeGreaterThan(3);
    const allowed = [...Object.values(colors), ...CATEGORY_COLORS, ...others];
    return shown.filter((color) => !allowed.includes(color));
  };

  expect(inTheme(LIGHT_COLORS)).toEqual([]);
  await screen.setColors(OTHER_COLORS);
  expect(inTheme(OTHER_COLORS)).toEqual([]);
};

// Also the header, which each screen sets by itself.
it.each(SCREENS)(
  '%s changes all its colors while open',
  async (_, Screen, params = {}) => {
    await changesItsColors(await openScreen(Screen, params));
  },
);

it.each(WINDOWS)(
  'the window of %s changes all its colors while open',
  async (_, Screen, path, inside, params = {}) => {
    const screen = await openScreen(Screen, params);
    expect(screen.texts()).not.toContain(inside);
    for (const button of path) await screen.press(button);
    expect(screen.texts()).toContain(inside);

    const isDetail = Screen === TransactionsScreen;
    await changesItsColors(screen, ...(isDetail ? [BACKDROP] : []));
    expect(screen.texts()).toContain(inside);
  },
);

it('a detail keeps the amount being typed when the colors change', async () => {
  const screen = await openScreen(TransactionsScreen);
  await screen.press('Comida-5.00€');
  await screen.type('Cantidad (€)', '12,');

  await changesItsColors(screen, BACKDROP);
  expect(screen.input('Cantidad (€)').props.value).toBe('12,');
});

it('the header changes its color when there is no balance', async () => {
  await AsyncStorage.setItem('transactions', '{');
  const screen = await openScreen(OverviewScreen, { period: 'MONTH' });
  expect(screen.texts()).toContain('Saldo no disponible');

  await changesItsColors(screen);
});
