import { StyleSheet } from 'react-native';
import { CATEGORY_COLORS } from '../shared/constants/constants';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import CategoriesScreen from '../ui/features/categories/CategoriesScreen';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import { resetStorage } from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-pie-chart', () => () => null);

// White cannot be read on the first one.
const YELLOW = CATEGORY_COLORS[2];
const BLUE = CATEGORY_COLORS[8];
const categoryOf = (color) => ({
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color,
  icon: 'cart-outline',
});
const styleOf = ({ props }) => StyleSheet.flatten(props.style) ?? {};
const nodesIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(nodesIn);
  if (!node || typeof node === 'string') return [];
  return [node, ...nodesIn(node.children)];
};
// What is painted with the color of the category, and the icons on it
const paintedIn = (screen, color) =>
  nodesIn(screen.toJSON()).filter(
    (node) => styleOf(node).backgroundColor === color,
  );
const iconColorsOn = (node) =>
  nodesIn(node.children).flatMap((child) =>
    /^\p{Co}$/u.test(child.children?.[0] ?? '') ? [styleOf(child).color] : [],
  );

afterEach(closeScreens);

// [screen, params, whether there is an icon on the color]
const SCENES = [
  ['Lista', TransactionsScreen, () => ({}), true],
  ['Añadir', AddExpenseScreen, () => ({}), true],
  ['Categorías', CategoriesScreen, () => ({}), true],
  ['Editar categoría', CategoryFormScreen, (category) => ({ category }), true],
  ['Mes', OverviewScreen, () => ({ period: 'MONTH' }), false],
];

describe.each(SCENES)('In %s', (_, Screen, paramsOf, hasIcon) => {
  it.each([
    ['yellow', 'dark', YELLOW, DARK_COLORS, DARK_COLORS.onBrightCategory],
    ['blue', 'dark', BLUE, DARK_COLORS, DARK_COLORS.onCategory],
    ['yellow', 'light', YELLOW, LIGHT_COLORS, LIGHT_COLORS.onCategory],
  ])('a %s category in %s', async (__, theme, color, COLORS, iconColor) => {
    const category = categoryOf(color);
    await resetStorage({
      accounts: [{ id: 'a1', name: 'Tarjeta' }],
      categories: [category],
      transactions: [
        {
          id: 't1',
          type: 'GASTOS',
          amount: 5,
          category: 'c1',
          account: 'a1',
          date: new Date().toISOString(),
        },
      ],
    });
    const screen = await openScreen(Screen, paramsOf(category));
    await screen.setColors(COLORS);

    const painted = paintedIn(screen, color);
    // In the form, the preview and the chosen color
    expect(painted).toHaveLength(Screen === CategoryFormScreen ? 2 : 1);
    expect(painted.flatMap(iconColorsOn)).toEqual(
      hasIcon ? painted.map(() => iconColor) : [],
    );
    const { borderWidth, borderColor } = styleOf(painted[0]);
    if (theme === 'dark') {
      expect(borderWidth).toBe(1);
      expect(borderColor).toBe(DARK_COLORS.categoryBorder);
    } else if (Screen !== AddExpenseScreen) {
      expect(borderWidth).toBeUndefined();
    }
  });
});
