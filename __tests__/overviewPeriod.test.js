import OverviewScreen from '../ui/features/overview/OverviewScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import {
  breakReadsOnceWritten,
  repairReads,
  resetStorage,
} from './helpers/storageFaults';
import AddExpenseScreen from '../ui/features/add/AddExpenseScreen';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
  useFocusEffect: jest.requireActual('@react-navigation/native').useFocusEffect,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-pie-chart', () => () => null);

const data = {
  accounts: [{ id: 'a1', name: 'Tarjeta' }],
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

beforeEach(() => resetStorage(data));
afterEach(closeScreens);

it.each(['DAY', 'WEEK', 'MONTH', 'YEAR'])(
  'keeps the %s that was open after retrying',
  async (period) => {
    // The title is next to the arrows.
    const title = (screen) => {
      const texts = screen.texts();
      return texts[texts.indexOf('<') + 1];
    };
    const screen = await openScreen(
      OverviewScreen,
      { period },
      AddExpenseScreen,
    );
    const current = title(screen);
    await screen.press('Periodo anterior');
    await screen.press('Periodo anterior');
    const chosen = title(screen);
    expect(chosen).not.toBe(current);

    // A saved expense that cannot be read back
    breakReadsOnceWritten('transactions');
    await screen.press('4');
    await screen.press('Comida');
    await screen.press('Selecciona cuenta');
    await screen.press('Tarjeta');
    await screen.press('Guardar');
    expect(screen.has('Reintentar')).toBe(true);

    repairReads();
    await screen.press('Reintentar');
    expect(title(screen)).toBe(chosen);
  },
);
