import { readdirSync } from 'fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, TextInput, View } from 'react-native';
import { act, create } from 'react-test-renderer';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import ThemedText from '../ui/components/ThemedText';
import ThemedTextInput from '../ui/components/ThemedTextInput';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';
import CategoriesScreen from '../ui/features/categories/CategoriesScreen';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import MovementDetailModal from '../ui/features/transactions/components/MovementDetailModal';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import {
  controlsIn,
  isHidden,
  nameOf,
  problemsIn,
} from './helpers/accessibility';
import {
  closeScreens,
  navigation,
  openScreen,
  settle,
} from './helpers/openScreen';
import { fillStore, SCREENS, WINDOWS } from './helpers/scenes';
import { holdWriteNumber, resetStorage } from './helpers/storageFaults';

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

const openWindow = async ([, Screen, path, inside, params = {}]) => {
  const screen = await openScreen(Screen, params);
  for (const button of path) await screen.press(button);
  expect(screen.texts()).toContain(inside);
  return screen;
};
const namesIn = (screen) =>
  controlsIn(screen.toJSON()).map(({ node }) => nameOf(node));
// The controls with that role: [name, whether it is the chosen one]
const choicesIn = (screen, role, state) =>
  controlsIn(screen.toJSON())
    .filter(({ node }) => node.props.accessibilityRole === role)
    .map(({ node }) => [nameOf(node), node.props.accessibilityState[state]]);
const chosenIn = (...args) =>
  choicesIn(...args).flatMap(([name, isChosen]) => (isChosen ? [name] : []));

describe('Everything that can be pressed or filled has a name and a role', () => {
  it.each(SCREENS)('in %s', async (_, Screen, params = {}) => {
    const screen = await openScreen(Screen, params);
    expect(controlsIn(screen.toJSON()).length).toBeGreaterThan(1);
    expect(problemsIn(screen.toJSON())).toEqual([]);
  });

  it.each(WINDOWS)('in the window of %s', async (...scene) => {
    const screen = await openWindow(scene);
    expect(problemsIn(screen.toJSON())).toEqual([]);
  });

  it.each(SCREENS)(
    'in %s when nothing loads',
    async (_, Screen, params = {}) => {
      for (const key of ['transactions', 'accounts', 'categories']) {
        await AsyncStorage.setItem(key, '{');
      }
      const screen = await openScreen(Screen, params);
      expect(problemsIn(screen.toJSON())).toEqual([]);
    },
  );

  // NewAccountScreen is not used.
  it('and no screen is missing from the list', () => {
    const files = readdirSync('ui/features', { recursive: true }).flatMap(
      (file) => /(\w+Screen)\.js$/.exec(file)?.[1] ?? [],
    );
    const listed = new Set(SCREENS.map(([, Screen]) => Screen.name));
    expect(files.filter((name) => !listed.has(name))).toEqual([
      'NewAccountScreen',
    ]);
  });
});

describe('The check fails with', () => {
  const press = () => {};
  const icon = <Ionicons name="add" />;
  it.each([
    [
      'a button without a name',
      () => <Pressable accessibilityRole="button" onPress={press} />,
      'no name',
    ],
    [
      'a button that is only an icon',
      () => (
        <Pressable accessibilityRole="button" onPress={press}>
          {icon}
        </Pressable>
      ),
      'an icon in its name',
    ],
    [
      'a button without a role',
      () => <Pressable accessibilityLabel="Sumar" onPress={press} />,
      'no role',
    ],
    [
      'a text that can be pressed',
      () => <ThemedText onPress={press}>Sumar</ThemedText>,
      'no role',
    ],
    [
      'a field with only an example',
      () => (
        <ThemedTextInput placeholder="Notas" value="" onChangeText={press} />
      ),
      'no name',
    ],
    [
      'a plain field',
      () => <TextInput placeholder="Notas" onChangeText={press} />,
      'no name',
    ],
    ['a picker without a name', () => <Picker />, 'no name'],
    [
      'a hidden button',
      () => (
        <View aria-hidden>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sumar"
            onPress={press}
          />
        </View>
      ),
      'hidden',
    ],
    [
      'a button that Android skips, but not for the one inside it',
      () => (
        <Pressable
          importantForAccessibility="no"
          accessibilityRole="button"
          accessibilityLabel="Fuera"
          onPress={press}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dentro"
            onPress={press}
          />
        </Pressable>
      ),
      'hidden: View "Fuera"',
    ],
  ])('%s', async (_, render, problem) => {
    let renderer;
    await act(async () => {
      renderer = create(render());
    });
    const problems = problemsIn(renderer.toJSON());
    await act(async () => renderer.unmount());
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(problem);
  });
});

describe('The chosen one is told', () => {
  it('in the tabs', async () => {
    const screen = await openScreen(AddExpenseScreen);
    expect(choicesIn(screen, 'tab', 'selected')).toEqual([
      ['GASTOS', true],
      ['INGRESOS', false],
    ]);
    await screen.press('INGRESOS');
    expect(chosenIn(screen, 'tab', 'selected')).toEqual(['INGRESOS']);
  });

  it('in the accounts, and in the button that opens them', async () => {
    const screen = await openScreen(AddExpenseScreen);
    await screen.press('Cuenta: sin elegir');
    expect(choicesIn(screen, 'radio', 'checked')).toEqual([
      ['Tarjeta', false],
      ['Efectivo', false],
    ]);
    await screen.press('Tarjeta');
    await screen.press('Cuenta: Tarjeta');
    expect(chosenIn(screen, 'radio', 'checked')).toEqual(['Tarjeta']);
  });

  it('in the colors and the icons', async () => {
    const screen = await openScreen(CategoryFormScreen);
    expect(chosenIn(screen, 'radio', 'checked')).toEqual(['Rojo', 'Carrito']);
    await screen.press('Verde lima');
    await screen.press('Mando de juegos');
    expect(chosenIn(screen, 'radio', 'checked')).toEqual([
      'Verde lima',
      'Mando de juegos',
    ]);
  });
});

it('the account to move to is told, with its balance', async () => {
  const screen = await openWindow(
    WINDOWS.find(([name]) => name === 'deleting an account'),
  );
  const EFECTIVO = 'Efectivo, menos 6.00 €';
  expect(choicesIn(screen, 'radio', 'checked')).toEqual([[EFECTIVO, false]]);
  await screen.press(EFECTIVO);
  expect(choicesIn(screen, 'radio', 'checked')).toEqual([[EFECTIVO, true]]);
});

it('an account card says its balance, or that it is not known', async () => {
  const known = await openScreen(AccountsScreen);
  expect(namesIn(known)).toEqual(
    expect.arrayContaining(['Tarjeta, 1.00 €', 'Efectivo, menos 6.00 €']),
  );
  await AsyncStorage.setItem('transactions', '{');
  const unknown = await openScreen(AccountsScreen);
  expect(namesIn(unknown)).toContain('Tarjeta, saldo no disponible');
});

it.each([
  ['account', AccountsScreen, 'Efectivo, menos 6.00 €', 'AccountForm', 'a2'],
  ['category', CategoriesScreen, 'Comida', 'CategoryForm', 'c1'],
])('the %s card opens its own item', async (kind, Screen, card, form, id) => {
  const screen = await openScreen(Screen);
  navigation.current.navigate = jest.fn();
  await screen.press(card);
  expect(navigation.current.navigate.mock.calls).toEqual([
    [form, { [kind]: expect.objectContaining({ id }) }],
  ]);
});

// A detail stays drawn while it slides out, so ask it whether it is open.
it.each(WINDOWS.slice(0, 3))(
  'the area outside the detail of %s closes it',
  async (...scene) => {
    const screen = await openWindow(scene);
    const isOpen = () =>
      screen.root
        .findAllByType(MovementDetailModal)
        .some(({ props }) => props.isVisible);
    expect(isOpen()).toBe(true);
    await screen.press('Cerrar');
    expect(isOpen()).toBe(false);
  },
);

it.each(WINDOWS.slice(3))(
  'the area outside the window of %s closes it',
  async (...scene) => {
    const [name, , , inside] = scene;
    const screen = await openWindow(scene);
    // The label is only in the area outside: a button «Cerrar» has just a text.
    await screen.press(
      name.startsWith('the calendar') ? 'Cerrar calendario' : 'Cerrar',
    );
    expect(screen.texts()).not.toContain(inside);
  },
);

it('«Guardar» says that it is disabled while a movement is saved', async () => {
  await resetStorage({
    accounts: [{ id: 'a1', name: 'Tarjeta' }],
    categories: [
      { id: 'c1', name: 'Comida', type: 'GASTOS', color: 'red', icon: 'add' },
    ],
  });
  const release = holdWriteNumber(1);
  const screen = await openScreen(AddExpenseScreen);
  const isDisabled = () =>
    controlsIn(screen.toJSON()).find(({ node }) => nameOf(node) === 'Guardar')
      .node.props.accessibilityState?.disabled === true;
  for (const button of ['4', 'Comida', 'Cuenta: sin elegir', 'Tarjeta']) {
    await screen.press(button);
  }
  expect(isDisabled()).toBe(false);
  await screen.pressWithoutWaiting('Guardar');
  expect(isDisabled()).toBe(true);
  await settle(release);
});

it('a disabled button says so', async () => {
  const screen = await openWindow(
    WINDOWS.find(([name]) => name === 'deleting an account'),
  );
  const disabled = () =>
    controlsIn(screen.toJSON()).flatMap(({ node }) =>
      node.props.accessibilityState?.disabled ? [nameOf(node)] : [],
    );
  expect(disabled()).toContain('Mover y eliminar la cuenta');
  await screen.press('Efectivo, menos 6.00 €');
  expect(disabled()).not.toContain('Mover y eliminar la cuenta');
});

describe('A field says its name after what Android reads', () => {
  const hintOf = (screen, name) =>
    controlsIn(screen.toJSON()).find(
      ({ node }) => node.props.onChangeText && nameOf(node) === name,
    ).node.props.accessibilityHint;

  it('once it has text, or if its example is not its name', async () => {
    const detail = await openWindow(WINDOWS[0]);
    expect(hintOf(detail, 'Cantidad (€)')).toBe('Campo: Cantidad (€)');
    // Empty: its example is read, and it is the name
    expect(hintOf(detail, 'Notas')).toBeUndefined();
    await detail.type('Notas', 'cena');
    expect(hintOf(detail, 'Notas')).toBe('Campo: Notas');

    const form = await openScreen(AccountFormScreen);
    expect(hintOf(form, 'Nombre de la cuenta')).toBe(
      'Campo: Nombre de la cuenta',
    );
    expect(hintOf(form, 'Balance')).toBe('Campo: Balance');
  });
});

it('a picker says what it is for and what is chosen', async () => {
  const detail = await openWindow(WINDOWS[0]);
  expect(namesIn(detail)).toEqual(
    expect.arrayContaining(['Categoría: Comida', 'Cuenta: Tarjeta']),
  );
});

it('a picker says «sin elegir» if what was chosen no longer exists', async () => {
  const screen = await openScreen(TransactionsScreen);
  await screen.press('Sin categoría, gasto, 5.00 €, sin cuenta');
  expect(namesIn(screen)).toEqual(
    expect.arrayContaining(['Categoría: sin elegir', 'Cuenta: sin elegir']),
  );
});

it('each row of the list is one piece', async () => {
  const screen = await openScreen(TransactionsScreen);
  expect(namesIn(screen)).toEqual(
    expect.arrayContaining([
      'Comida, gasto, 5.00 €',
      'Sin categoría, gasto, 5.00 €, sin cuenta',
      'Transferencia de Tarjeta a Efectivo, 3.00 €',
      'Ajuste de Tarjeta, 9.00 €',
      'Ajuste de Efectivo, menos 9.00 €',
    ]),
  );
});

describe('In a summary', () => {
  const nodesIn = (node) => {
    if (Array.isArray(node)) return node.flatMap(nodesIn);
    if (!node || typeof node === 'string') return [];
    return [node, ...nodesIn(node.children)];
  };
  const nodesOf = (screen) => nodesIn(screen.toJSON());
  const open = async (amounts, period = 'MONTH') => {
    const names = ['Casa', 'Ocio', 'Salud'];
    await resetStorage({
      accounts: [],
      categories: names.map((name) => ({
        id: name,
        name,
        type: 'GASTOS',
        color: '#DC2626',
        icon: 'home-outline',
      })),
      transactions: amounts.map((amount, i) => ({
        id: `t${i}`,
        type: 'GASTOS',
        amount,
        category: names[i],
        account: 'a1',
        date: new Date().toISOString(),
      })),
    });
    return openScreen(OverviewScreen, { period });
  };
  const rows = (screen) =>
    nodesOf(screen)
      .filter(({ props }) => props.accessible && !props.onClick)
      .map(({ props }) => props.accessibilityLabel);

  it('each row is one piece, and no part is «0 %»', async () => {
    expect(rows(await open([420, 171.5]))).toEqual([
      'Casa, 420.00 €, 71 %',
      'Ocio, 171.50 €, 29 %',
    ]);
    expect(rows(await open([1000, 5, 4.9]))).toEqual([
      'Casa, 1000.00 €, 99 %',
      'Ocio, 5.00 €, menos del 1 %',
      'Salud, 4.90 €, menos del 1 %',
    ]);
  });

  it('the chart is hidden', async () => {
    const screen = await open([420]);
    const hidden = nodesOf(screen).filter(isHidden);
    expect(hidden.flatMap(nodesIn).map(({ type }) => type)).toContain(
      'PieChart',
    );
  });

  it.each(['DAY', 'WEEK', 'MONTH', 'YEAR'])(
    'the new period is announced: %s',
    async (period) => {
      const screen = await open([420], period);
      const announced = () =>
        nodesOf(screen)
          .filter(({ props }) => props.accessibilityLiveRegion === 'polite')
          .map(({ children }) => children.join(''));
      const before = announced();
      expect(before).toHaveLength(1);
      await screen.press('Periodo anterior');
      expect(announced()).toHaveLength(1);
      expect(announced()).not.toEqual(before);
    },
  );
});

it.each([
  ['an account', AccountFormScreen, 'Nombre de cuenta'],
  ['a category', CategoryFormScreen, 'Nombre de categoría'],
])('the preview of %s is hidden', async (_, Screen, text) => {
  const screen = await openScreen(Screen);
  const isInsideHidden = (node) =>
    Boolean(node) && (isHidden(node) || isInsideHidden(node.parent));
  const [shown] = screen.root.findAll(
    ({ type, props }) => type === 'Text' && props.children === text,
  );
  expect(isInsideHidden(shown)).toBe(true);
});
