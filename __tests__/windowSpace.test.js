import {
  DeviceEventEmitter,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
} from 'react-native';
import { act } from 'react-test-renderer';
import { closeScreens, openScreen } from './helpers/openScreen';
import { fillStore, WINDOWS } from './helpers/scenes';

// On Android a window takes the whole screen, bars included, and it does not
// shrink for the keyboard. How it really looks is only seen on a device.
const BARS = { top: 24, bottom: 48, left: 0, right: 0 };
const SCREEN_HEIGHT = 800;
const KEYBOARD_TOP = 500;

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock('react-native-safe-area-context', () => ({
  ...require('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => BARS,
}));
jest.mock('react-native-pie-chart', () => 'PieChart');
// Its part for Android needs native code
jest.mock('@react-native-picker/picker', () => {
  function Picker() {
    return null;
  }
  Picker.Item = Picker;
  return { Picker };
});

const runOn = (os) => jest.replaceProperty(Platform, 'OS', os);

beforeEach(fillStore);
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

const openWindows = async ([, Screen, path, inside, params = {}]) => {
  const screen = await openScreen(Screen, params);
  for (const button of path) await screen.press(button);
  expect(screen.texts()).toContain(inside);
  const windows = screen.root
    .findAllByType(Modal)
    .filter(({ props }) => props.visible);
  expect(windows.length).toBeGreaterThan(0);
  return windows;
};
const styleOf = (node) => StyleSheet.flatten(node.props.style) ?? {};
// The first one drawn, around everything else
const outerView = (window) =>
  window.findAll(({ type }) => type === 'View', { deep: false })[0];
const keyboard = (name, screenY) =>
  act(async () =>
    DeviceEventEmitter.emit(name, { duration: 0, endCoordinates: { screenY } }),
  );

describe.each(WINDOWS)('the window of %s, on Android', (...scene) => {
  beforeEach(() => runOn('android'));

  it('leaves both bars free, without a background over them', async () => {
    for (const window of await openWindows(scene)) {
      const style = styleOf(outerView(window));
      expect(style).toMatchObject({ paddingTop: 24, paddingBottom: 48 });
      expect(style.backgroundColor).toBeUndefined();
    }
  });

  it('stays above the keyboard, and goes back when it closes', async () => {
    for (const window of await openWindows(scene)) {
      const space = window.findByType(KeyboardAvoidingView);
      const outer = () =>
        space.findAll(({ type }) => type === 'View', { deep: false })[0];
      await act(async () =>
        outer().props.onLayout({
          persist: () => {},
          nativeEvent: {
            layout: {
              x: 0,
              y: BARS.top,
              width: 400,
              height: SCREEN_HEIGHT - BARS.top - BARS.bottom,
            },
          },
        }),
      );
      await keyboard('keyboardDidShow', KEYBOARD_TOP);
      // Only what the keyboard covers: the bar below is already left free
      expect(styleOf(outer()).paddingBottom).toBe(
        SCREEN_HEIGHT - BARS.bottom - KEYBOARD_TOP,
      );
      await keyboard('keyboardDidHide', SCREEN_HEIGHT);
      expect(styleOf(outer()).paddingBottom).toBe(0);
    }
  });
});

it.each(WINDOWS)(
  'the window of %s does not change on web',
  async (...scene) => {
    runOn('web');
    for (const window of await openWindows(scene)) {
      expect(window.findAllByType(KeyboardAvoidingView)).toHaveLength(0);
      expect(styleOf(outerView(window)).paddingTop).toBeUndefined();
    }
  },
);
