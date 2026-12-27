import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Alert, Appearance, StatusBar } from 'react-native';
import { act, create } from 'react-test-renderer';
import { ThemeProvider, useColors } from '../shared/context/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import ThemedTextInput from '../ui/components/ThemedTextInput';
import SettingsScreen from '../ui/features/settings/SettingsScreen';
import { resetPhone, setPhone, systemScheme } from './helpers/phoneTheme';
import {
  breakReads,
  countWrites,
  failWriteNumber,
  holdNextRead,
  holdNextReadToFail,
  holdWriteNumber,
  resetStorage,
  storedText,
} from './helpers/storageFaults';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => require('./helpers/phoneTheme').usePhoneScheme(),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: () => {} }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let renderer;
let colors;
let unmounted;

function Form() {
  colors = useColors();
  const [typed, setTyped] = useState('');
  useEffect(() => () => (unmounted = true), []);
  return (
    <ThemedTextInput testID="field" value={typed} onChangeText={setTyped} />
  );
}

const open = () =>
  act(async () => {
    renderer = create(
      <ThemeProvider>
        <Form />
        <SettingsScreen />
      </ThemeProvider>,
    );
  });
// Only what the app waits with: act() needs the rest to be real.
const holdClock = () =>
  jest.useFakeTimers({
    doNotFake: [
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'performance',
      'Date',
    ],
  });
const close = () => act(async () => renderer?.unmount());

const radio = (label) =>
  renderer.root.find(
    ({ props }) => props.accessibilityLabel === label && props.onPress,
  );
const choose = (label) => act(async () => radio(label).props.onPress());
const chosen = () =>
  ['Como el móvil', 'Claro', 'Oscuro'].filter(
    (label) => radio(label).props['aria-checked'],
  );
const field = () =>
  renderer.root.findAll(({ props }) => props.testID === 'field')[0];

const seesDark = () => {
  expect(colors).toBe(DARK_COLORS);
  expect(renderer.root.findByType(StatusBar).props.barStyle).toBe(
    'light-content',
  );
  expect(systemScheme()).toBe('dark');
};
const seesLight = () => {
  expect(colors).toBe(LIGHT_COLORS);
  expect(renderer.root.findByType(StatusBar).props.barStyle).toBe(
    'dark-content',
  );
  expect(systemScheme()).toBe('light');
};

beforeEach(async () => {
  colors = null;
  unmounted = false;
  renderer = undefined;
  resetPhone('light');
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage();
});
afterEach(async () => {
  await close();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('starts following the phone, also with data from before', async () => {
  await resetStorage({ transactions: [{ id: 't1' }], accounts: [] });
  await open();
  expect(chosen()).toEqual(['Como el móvil']);
  seesLight();

  await setPhone('dark');
  seesDark();
  await setPhone('light');
  seesLight();
});

it('changes at once, stays in Ajustes and is there when reopened', async () => {
  await open();
  await choose('Oscuro');
  expect(chosen()).toEqual(['Oscuro']);
  seesDark();
  expect(unmounted).toBe(false);

  await close();
  resetPhone('light');
  await open();
  expect(chosen()).toEqual(['Oscuro']);
  seesDark();
});

it('a chosen theme does not follow the phone, until asked to', async () => {
  await open();
  await choose('Claro');
  await setPhone('dark');
  seesLight();

  await choose('Como el móvil');
  expect(chosen()).toEqual(['Como el móvil']);
  seesDark();
});

it('shows the chosen theme also where the system cannot follow it', async () => {
  // As on web, which has no setColorScheme
  Appearance.setColorScheme = jest.fn();
  await open();
  await choose('Oscuro');
  expect(colors).toBe(DARK_COLORS);
});

it('keeps what was typed when the phone or the option changes', async () => {
  await open();
  await act(async () => field().props.onChangeText('a medias'));
  await setPhone('dark');
  seesDark();
  expect(field().props.value).toBe('a medias');

  await choose('Claro');
  seesLight();
  expect(field().props.value).toBe('a medias');
  expect(unmounted).toBe(false);
});

it('the chosen one is not told only by its color', async () => {
  await open();
  const iconOf = (label) =>
    radio(label).findAll(({ props }) => props.name)[0].props.name;
  expect(iconOf('Como el móvil')).toBe('radio-button-on');
  expect(iconOf('Oscuro')).toBe('radio-button-off');
});

it('does not touch the rest of what is stored', async () => {
  const data = {
    accounts: [{ id: 'a1' }],
    categories: [{ id: 'c1' }],
    transactions: [{ id: 't1' }],
    transfers: [{ id: 'x1' }],
    adjustments: [{ id: 'j1' }],
  };
  await resetStorage(data);
  await open();
  for (const label of ['Oscuro', 'Claro', 'Como el móvil']) await choose(label);

  expect((await AsyncStorage.getAllKeys()).sort()).toEqual(
    [...Object.keys(data), 'theme'].sort(),
  );
  for (const [key, value] of Object.entries(data)) {
    expect(await storedText(key)).toBe(JSON.stringify(value));
  }
});

describe('reading the option', () => {
  it('draws nothing until it is known, to not show the other theme', async () => {
    await AsyncStorage.setItem('theme', 'dark');
    const release = holdNextRead('theme');
    await open();
    expect(renderer.toJSON()).toBeNull();

    await act(async () => release());
    seesDark();
  });

  it('stays with what it read when the wait would have ended', async () => {
    await AsyncStorage.setItem('theme', 'dark');
    holdClock();
    await open();
    seesDark();
    await act(async () => jest.advanceTimersByTime(1500));
    expect(chosen()).toEqual(['Oscuro']);
    seesDark();
  });

  it('opens when it cannot be read', async () => {
    await AsyncStorage.setItem('theme', 'dark');
    breakReads('theme');
    await open();
    expect(chosen()).toEqual(['Como el móvil']);
    seesLight();
    expect(await storedText('theme')).toBe('dark');
  });

  it('opens after a second when it takes long, and uses it if it comes', async () => {
    await AsyncStorage.setItem('theme', 'dark');
    const release = holdNextRead('theme');
    holdClock();
    await open();
    await act(async () => jest.advanceTimersByTime(999));
    expect(renderer.toJSON()).toBeNull();
    await act(async () => jest.advanceTimersByTime(1));
    expect(chosen()).toEqual(['Como el móvil']);
    seesLight();

    await act(async () => release());
    expect(chosen()).toEqual(['Oscuro']);
    seesDark();
  });

  it.each([
    ['works', holdNextRead],
    ['fails', holdNextReadToFail],
  ])('a late read that %s does not undo a choice', async (_, hold) => {
    await AsyncStorage.setItem('theme', 'dark');
    const release = hold('theme');
    holdClock();
    await open();
    await act(async () => jest.advanceTimersByTime(1000));
    await choose('Claro');
    await act(async () => release());

    expect(chosen()).toEqual(['Claro']);
    seesLight();
    expect(await storedText('theme')).toBe('light');
  });
});

describe('saving it', () => {
  it('when it fails, warns and the mark, the colors and the notice agree', async () => {
    await open();
    failWriteNumber(1);
    await choose('Oscuro');

    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(Alert.alert.mock.calls[0][1]).toBe(
      'No se ha podido guardar el tema. Se verá así hasta que cierres la app.',
    );
    expect(chosen()).toEqual(['Oscuro']);
    seesDark();
    expect(await storedText('theme')).toBeNull();

    // Pressing it again tries again.
    await choose('Oscuro');
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(await storedText('theme')).toBe('dark');
  });

  const pressTwice = (first, second) =>
    act(async () => {
      radio(first).props.onPress();
      radio(second).props.onPress();
    });

  it('keeps the last of two quick presses', async () => {
    await open();
    await pressTwice('Oscuro', 'Claro');
    expect(chosen()).toEqual(['Claro']);
    expect(await storedText('theme')).toBe('light');
    expect(countWrites()).toBe(1);
  });

  it('keeps the last one when the first takes longer', async () => {
    await open();
    const release = holdWriteNumber(1);
    await choose('Oscuro');
    await choose('Claro');
    seesLight();
    await act(async () => release());

    expect(await storedText('theme')).toBe('light');
    expect(countWrites()).toBe(2);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('keeps the last one when the first fails, without a notice', async () => {
    await open();
    let fail;
    const write = AsyncStorage.multiSet.getMockImplementation();
    AsyncStorage.multiSet.mockImplementationOnce(
      () => new Promise((_, reject) => (fail = () => reject(new Error('x')))),
    );
    await choose('Oscuro');
    await choose('Claro');
    await act(async () => fail());

    expect(await storedText('theme')).toBe('light');
    expect(chosen()).toEqual(['Claro']);
    expect(Alert.alert).not.toHaveBeenCalled();
    AsyncStorage.multiSet.mockImplementation(write);
  });

  it('warns when the last one fails, though the first was saved', async () => {
    await open();
    await choose('Oscuro');
    failWriteNumber(1);
    await choose('Claro');
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(chosen()).toEqual(['Claro']);
    seesLight();
  });
});
