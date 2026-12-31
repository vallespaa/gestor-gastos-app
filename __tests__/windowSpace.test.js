import {
  DeviceEventEmitter,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
} from 'react-native';
import { act } from 'react-test-renderer';
import { LIGHT_COLORS } from '../shared/styles/global';
import { closeScreens, openScreen } from './helpers/openScreen';
import { fillStore, WINDOWS } from './helpers/scenes';

// On Android a window takes the whole screen, bars included, and it does not
// shrink for the keyboard. How it really looks is only seen on a device.
const BARS = { top: 24, bottom: 48, left: 0, right: 0 };
const mockInsets = { current: BARS };
const SCREEN_HEIGHT = 800;
const KEYBOARD_TOP = 500;

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock('react-native-safe-area-context', () => ({
  ...require('react-native-safe-area-context/jest/mock').default,
  useSafeAreaInsets: () => mockInsets.current,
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

beforeEach(async () => {
  mockInsets.current = BARS;
  // As on a device: called on its own, without Keyboard, it is an error there
  jest.spyOn(Keyboard, 'isVisible').mockImplementation(function () {
    if (this !== Keyboard) throw new TypeError('isVisible without Keyboard');
    return false;
  });
  await fillStore();
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

let screen;
const openWindows = async ([, Screen, path, inside, params = {}]) => {
  screen = await openScreen(Screen, params);
  for (const button of path) await screen.press(button);
  expect(screen.texts()).toContain(inside);
  const windows = screen.root
    .findAllByType(Modal)
    .filter(({ props }) => props.visible);
  expect(windows.length).toBeGreaterThan(0);
  return windows;
};
// Everything is drawn again, as when the bars change on a device
const changeBars = (bars) => {
  mockInsets.current = { ...BARS, ...bars };
  return screen.setColors({ ...LIGHT_COLORS });
};
const styleOf = (node) => StyleSheet.flatten(node.props.style) ?? {};
const viewsIn = (node) => node.findAll(({ type }) => type === 'View');
const textsIn = (node) => node.findAll(({ type }) => type === 'Text');
const keyboard = (name, screenY, height = 0) =>
  act(async () =>
    DeviceEventEmitter.emit(name, {
      duration: 0,
      endCoordinates: { screenY, height },
    }),
  );
// What leaves the space of the bar below free
const paddedIn = (window) =>
  viewsIn(window).find((view) => styleOf(view).paddingBottom >= BARS.bottom);

describe.each(WINDOWS)('the window of %s', (...scene) => {
  it('has only its background over the bars', async () => {
    for (const window of await openWindows(scene)) {
      const [background, content] = viewsIn(window);
      expect(styleOf(background)).toMatchObject(StyleSheet.absoluteFill);
      expect(styleOf(background).backgroundColor).toBeTruthy();
      expect(background.children).toEqual([]);

      expect(styleOf(content).paddingTop).toBe(BARS.top);
      expect(textsIn(window).length).toBeGreaterThan(0);
      expect(textsIn(paddedIn(window))).toHaveLength(textsIn(window).length);
      // Or a long list would grow over the bar above
      const { maxHeight, flex } = styleOf(paddedIn(window));
      expect(maxHeight ?? flex).toBeTruthy();
    }
  });

  it('stays above the keyboard, and goes back when it closes', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    for (const window of await openWindows(scene)) {
      const space = () => viewsIn(window.findByType(KeyboardAvoidingView))[0];
      await act(async () =>
        space().props.onLayout({
          persist: () => {},
          nativeEvent: {
            layout: {
              x: 0,
              y: BARS.top,
              width: 400,
              height: SCREEN_HEIGHT - BARS.top,
            },
          },
        }),
      );
      for (let time = 1; time <= 2; time += 1) {
        await keyboard('keyboardDidShow', KEYBOARD_TOP);
        // With the space of the bar, which the keyboard also covers: no gap left
        expect(styleOf(space()).paddingBottom + BARS.bottom).toBe(
          SCREEN_HEIGHT - KEYBOARD_TOP,
        );
        // Android gives here the height without the bars, not a position
        await keyboard(
          'keyboardDidHide',
          SCREEN_HEIGHT - BARS.top - BARS.bottom,
        );
        expect(styleOf(space()).paddingBottom).toBe(0);
      }
    }
  });

  // Measured there: 24 of the bar and 268 of the keyboard
  it('does not count the keyboard as part of the bar in Expo Go 58', async () => {
    mockInsets.current = { ...BARS, bottom: 24 };
    for (const window of await openWindows(scene)) {
      const paddings = () =>
        viewsIn(window).map((view) => styleOf(view).paddingBottom);
      const closed = paddings();
      await changeBars({ bottom: 292 });
      await keyboard('keyboardDidShow', 597, 268);
      expect(paddings()).toEqual(closed);

      await changeBars({ bottom: 24 });
      await keyboard('keyboardDidHide', 866);
      expect(paddings()).toEqual(closed);
    }
  });

  it('leaves no space where there are no bars, as on web', async () => {
    mockInsets.current = { top: 0, bottom: 0, left: 0, right: 0 };
    for (const window of await openWindows(scene)) {
      expect(styleOf(viewsIn(window)[1]).paddingTop).toBe(0);
      expect(paddedIn(window)).toBeUndefined();
    }
  });
});
