import 'react-native-gesture-handler/jestSetup';
import { act, create } from 'react-test-renderer';
import { Drawer } from 'react-native-drawer-layout';
import { GestureDetector } from 'react-native-gesture-handler';
import App from '../App';
import { resetPhone } from './helpers/phoneTheme';
import { resetStorage } from './helpers/storageFaults';

// The side menu with a finger. It runs code that the button does not, and the
// Android flows only use the button. How it moves is only seen on a device.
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

const isOpen = () => renderer.root.findByType(Drawer).props.open;
// What Gesture Handler calls from the first touch until the finger is lifted
const drag = async (translationX) => {
  const { handlers } =
    renderer.root.findAllByType(GestureDetector)[0].props.gesture;
  const event = {
    x: 0,
    translationX,
    velocityX: Math.sign(translationX) * 900,
  };
  for (const step of ['onBegin', 'onStart', 'onChange', 'onEnd']) {
    await act(async () => handlers[step](event, true));
  }
};

it('opens and closes the menu', async () => {
  expect(isOpen()).toBe(false);
  await drag(250);
  expect(isOpen()).toBe(true);
  await drag(-250);
  expect(isOpen()).toBe(false);
});
