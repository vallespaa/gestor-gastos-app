import { DeviceEventEmitter } from 'react-native';
import { act, create } from 'react-test-renderer';
import { useBottomSpace } from '../ui/hooks/useBottomSpace';

const mockInsets = { bottom: 24 };
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => mockInsets,
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let renderer;
let space;
function Host() {
  space = useBottomSpace();
  return null;
}
// The library draws again when the bars change
const setBar = (bottom) =>
  act(async () => {
    mockInsets.bottom = bottom;
    renderer.update(<Host />);
  });
const show = (height) =>
  act(async () =>
    DeviceEventEmitter.emit('keyboardDidShow', { endCoordinates: { height } }),
  );
const hide = () =>
  act(async () =>
    DeviceEventEmitter.emit('keyboardDidHide', { endCoordinates: {} }),
  );

beforeEach(async () => {
  mockInsets.bottom = 24;
  await act(async () => {
    renderer = create(<Host />);
  });
});
afterEach(() => act(async () => renderer.unmount()));

it.each([
  ['before', [() => setBar(292), () => show(268)]],
  ['after', [() => show(268), () => setBar(292)]],
])(
  'takes the keyboard off the bar if the bar changes %s it is announced',
  async (_, steps) => {
    for (const step of steps) await step();
    expect(space).toBeCloseTo(24);
    await hide();
    await setBar(24);
    expect(space).toBe(24);
  },
);

it('follows a keyboard that changes height', async () => {
  await show(268);
  await setBar(292);
  await show(330);
  await setBar(354);
  expect(space).toBeCloseTo(24);
});

it.each([24, 48])('leaves a bar of %d alone, as on the APK', async (bar) => {
  await setBar(bar);
  await show(268);
  expect(space).toBe(bar);
  await hide();
  expect(space).toBe(bar);
});

it('does not take a very low keyboard off a real bar', async () => {
  await setBar(48);
  await show(40);
  expect(space).toBe(48);
});
