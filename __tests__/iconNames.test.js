import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_ICONS } from '../shared/constants/constants';
import { iconsIn, missingIn } from './helpers/icons';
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
jest.mock('react-native-pie-chart', () => 'PieChart');

beforeEach(fillStore);
afterEach(closeScreens);

// Stored with each category: one that disappears would also break old data.
it('every icon that a category can have exists', () => {
  expect(CATEGORY_ICONS.length).toBeGreaterThan(0);
  expect(CATEGORY_ICONS.filter((icon) => !(icon in Ionicons.glyphMap))).toEqual(
    [],
  );
});

it.each(SCREENS)('every icon of %s exists', async (_, Screen, params = {}) => {
  const { root } = await openScreen(Screen, params);
  expect(missingIn(root)).toEqual([]);
});

it.each(WINDOWS)(
  'every icon of the window of %s exists',
  async (_, Screen, path, inside, params = {}) => {
    const screen = await openScreen(Screen, params);
    for (const button of path) await screen.press(button);
    expect(screen.texts()).toContain(inside);
    expect(missingIn(screen.root)).toEqual([]);
  },
);

it('the icons are found, and one that does not exist is noticed', async () => {
  const { root } = await openScreen(() => (
    <Ionicons name="not-an-icon" color="red" />
  ));
  expect(iconsIn(root)).toHaveLength(1);
  expect(missingIn(root)).toEqual(['not-an-icon']);
});
