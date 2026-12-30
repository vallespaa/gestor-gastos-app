import { Modal } from 'react-native';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import { fillStore } from './helpers/scenes';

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

const openWindows = (screen) =>
  screen.root.findAllByType(Modal).filter(({ props }) => props.visible);

// The first «Cerrar» is the area around the panel. Below there is a button with
// the same name, so it must not be found by its name alone.
it.each([
  ['choosing an account', 'Selecciona cuenta', 'Selecciona una cuenta'],
  ['the note', 'Añadir nota', 'Escribe una nota'],
])('a touch outside closes the window of %s', async (_, button, inside) => {
  const screen = await openScreen(AddExpenseScreen);
  await screen.press(button);
  expect(screen.texts()).toContain(inside);

  const [outside] = openWindows(screen)[0].findAll(
    ({ props }) => props.accessibilityLabel === 'Cerrar' && props.onPress,
  );
  expect(outside.findAll(({ type }) => type === 'Text').length).toBe(0);
  await settle(outside.props.onPress);
  expect(openWindows(screen).length).toBe(0);
});
