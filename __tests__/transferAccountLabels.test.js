import TransferDetailModal from '../ui/features/transactions/components/TransferDetailModal';
import TransferFormScreen from '../ui/features/transfers/TransferFormScreen';
import { closeScreens, openScreen } from './helpers/openScreen';
import { resetStorage } from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const transfer = {
  id: 'f1',
  fromAccountId: 'a1',
  toAccountId: 'a2',
  amount: 30,
  date: '2025-03-04T10:20:30.456Z',
};

const Detail = () => (
  <TransferDetailModal isVisible onClose={() => {}} transfer={transfer} />
);

beforeEach(() =>
  resetStorage({
    accounts: [
      { id: 'a1', name: 'Tarjeta' },
      { id: 'a2', name: 'Efectivo' },
    ],
    transfers: [transfer],
  }),
);
afterEach(closeScreens);

const LABELS = ['Cuenta de origen', 'Cuenta de destino'];
const isHidden = (node) =>
  Boolean(node) &&
  (node.props['aria-hidden'] === true || isHidden(node.parent));

// The visible labels and the pickers, from top to bottom.
const fields = (screen) => {
  const found = screen.root
    .findAll(
      ({ type, props }) =>
        (type === 'Text' && LABELS.includes(props.children)) ||
        (props.testID && props.onValueChange),
    )
    .map((node) => node.props.testID ?? node.props.children);
  return found.filter((name, i) => name !== found[i - 1]);
};

const pickerOf = (screen, testID) =>
  screen.root.findAll(
    ({ props }) => props.testID === testID && props.onValueChange,
  )[0];

describe.each([
  ['the new transfer form', TransferFormScreen, ''],
  ['the detail of a transfer', Detail, 'detalle-'],
])('In %s', (_, Screen, prefix) => {
  it('each account has its label above, also once chosen', async () => {
    const screen = await openScreen(Screen);
    const expected = [
      'Cuenta de origen',
      `${prefix}cuenta-origen`,
      'Cuenta de destino',
      `${prefix}cuenta-destino`,
    ];
    expect(fields(screen)).toEqual(expected);

    await screen.pick(`${prefix}cuenta-origen`, 'a2');
    await screen.pick(`${prefix}cuenta-destino`, 'a1');
    expect(fields(screen)).toEqual(expected);
  });

  it('each picker shows and changes its own account', async () => {
    const screen = await openScreen(Screen);
    const chosen = () =>
      ['cuenta-origen', 'cuenta-destino'].map(
        (id) => pickerOf(screen, `${prefix}${id}`).props.selectedValue,
      );
    const [, destination] = chosen();

    await screen.pick(`${prefix}cuenta-origen`, 'a2');
    expect(chosen()).toEqual(['a2', destination]);

    await screen.pick(`${prefix}cuenta-destino`, 'a1');
    expect(chosen()).toEqual(['a2', 'a1']);
  });

  it('a screen reader finds each name only in its picker', async () => {
    const screen = await openScreen(Screen);
    const texts = screen.root.findAll(
      ({ type, props }) => type === 'Text' && LABELS.includes(props.children),
    );
    expect(texts).toHaveLength(2);
    texts.forEach((text) => expect(isHidden(text)).toBe(true));

    const nameOf = (testID) =>
      pickerOf(screen, testID).props.accessibilityLabel;
    await screen.pick(`${prefix}cuenta-origen`, '');
    await screen.pick(`${prefix}cuenta-destino`, 'a1');
    expect(nameOf(`${prefix}cuenta-origen`)).toBe(
      'Cuenta de origen: sin elegir',
    );
    expect(nameOf(`${prefix}cuenta-destino`)).toBe(
      'Cuenta de destino: Tarjeta',
    );
  });
});
