import { StyleSheet } from 'react-native';
import { act, create } from 'react-test-renderer';
import 'react-native-gesture-handler/jestSetup';
import App from '../App';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import { controlsIn, nameOf, problemsIn } from './helpers/accessibility';
import { iconsIn, missingIn } from './helpers/icons';
import { resetPhone, setPhone } from './helpers/phoneTheme';
import { resetStorage } from './helpers/storageFaults';

// The real navigators, with their headers and the drawer.
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => require('./helpers/phoneTheme').usePhoneScheme(),
}));
jest.mock('react-native-pie-chart', () => () => null);
// Gesture Handler asks it for things that only exist on a device
jest.mock('react-native-worklets', () =>
  require('react-native-worklets/src/mock'),
);
jest.mock('react-native-reanimated', () =>
  require('react-native-reanimated/mock'),
);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let renderer;
beforeEach(async () => {
  await resetStorage();
  resetPhone('light');
  await act(async () => {
    renderer = create(<App />);
  });
});
afterEach(() => act(async () => renderer.unmount()));

const nodesIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(nodesIn);
  if (!node || typeof node === 'string') return [];
  return [node, ...nodesIn(node.children)];
};
const nodes = () => nodesIn(renderer.toJSON());
const colorsOf = ({ props: { style, ...props } }) =>
  Object.fromEntries(
    Object.entries({ ...props, ...StyleSheet.flatten(style) }).filter(
      ([name, value]) => /color$/i.test(name) && value,
    ),
  );
const textsNamed = (text) =>
  nodes()
    .filter(({ type, children }) => type === 'Text' && children?.[0] === text)
    .map((node) => colorsOf(node).color);
const press = (label) =>
  act(async () =>
    renderer.root
      .findAll(
        (node) =>
          node.props.onPress &&
          (node.props.label === label ||
            node.findAll(({ props }) => props.children === label).length > 0),
      )
      .at(-1)
      .props.onPress(),
  );

// React Navigation makes these two from the ones it gets
const seenThrough = (hex, alpha) => {
  const parts = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${parts.join(', ')}, ${alpha})`;
};
const UNSELECTED = seenThrough(DARK_COLORS.text, 0.68);
const SELECTED_ROW = seenThrough(DARK_COLORS.accent, 0.12);
// The shadow of the header, not visible, and what goes behind the drawer
const OVERLAYS = ['rgba(255, 255, 255, 0.45)', 'rgba(0, 0, 0, 0.5)'];

it('the headers and the drawer change with the theme while open', async () => {
  expect(textsNamed('Gestor de Gastos')).toEqual([LIGHT_COLORS.plainText]);

  await setPhone('dark');
  expect(textsNamed('Gestor de Gastos')).toEqual([DARK_COLORS.plainText]);
  expect(textsNamed('Mes')).toEqual([DARK_COLORS.accent]);
  expect(textsNamed('Lista')).toEqual([UNSELECTED]);

  const allowed = [
    ...Object.values(DARK_COLORS),
    ...OVERLAYS,
    UNSELECTED,
    SELECTED_ROW,
    'transparent',
  ];
  const strange = nodes()
    .flatMap((node) => Object.values(colorsOf(node)))
    .filter((color) => !allowed.includes(color));
  expect(strange).toEqual([]);
});

it('the drawer is a window over the screen', async () => {
  await setPhone('dark');
  const drawer = nodes().filter(
    (node) =>
      colorsOf(node).backgroundColor === DARK_COLORS.surface &&
      nodesIn(node.children).some(({ children }) =>
        children?.includes('Gestor de Gastos'),
      ),
  );
  expect(drawer).toHaveLength(1);
});

it('so do the headers of the screens that open over it', async () => {
  const headers = () =>
    nodes()
      .filter(({ type }) => type === 'RNSScreenStackHeaderConfig')
      .map(colorsOf);
  await press('Ajustes');
  await press('Cuentas');
  const opened = headers();
  expect(opened).toHaveLength(2);
  expect(opened[1].titleColor).toBe(LIGHT_COLORS.text);

  await setPhone('dark');
  expect(headers()[1]).toMatchObject({
    backgroundColor: DARK_COLORS.background,
    color: DARK_COLORS.text,
    titleColor: DARK_COLORS.text,
  });
});

it('every icon of the menu exists', () => {
  expect(iconsIn(renderer.root).map(({ name }) => name)).toEqual(
    expect.arrayContaining(['view-agenda', 'calendar-view-day', 'settings']),
  );
  expect(missingIn(renderer.root)).toEqual([]);
});

describe('for a screen reader', () => {
  const names = () =>
    controlsIn(renderer.toJSON()).map(({ node }) => nameOf(node));

  it('the headers and the menu have names, in Spanish', async () => {
    expect(problemsIn(renderer.toJSON())).toEqual([]);
    expect(names()).toEqual(
      expect.arrayContaining([
        'Abrir menú',
        'Cerrar menú',
        'Lista',
        'Día',
        'Semana',
        'Mes',
        'Año',
        'Ajustes',
      ]),
    );
    expect(names().join()).not.toMatch(/\b(menu|drawer|back|close|show)\b/i);

    await press('Ajustes');
    await press('Cuentas');
    expect(names()).toContain('Nueva cuenta');
    expect(names().join()).not.toMatch(/\b(menu|drawer|back|close|show)\b/i);
  });
});
