import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import { act } from 'react-test-renderer';

// The theme of the phone, and the one the app asks Android for, as in the
// device: while the app asks for one, useColorScheme() no longer gives the
// phone's. Use it with
//   jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
//     __esModule: true,
//     default: () => require('./helpers/phoneTheme').usePhoneScheme(),
//   }));
let phone;
let asked;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export const usePhoneScheme = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => asked ?? phone,
  );

export const resetPhone = (scheme = 'light') => {
  phone = scheme;
  asked = null;
  Appearance.setColorScheme = jest.fn((next) => {
    // What React Native 0.88 asks for. null is an error in the native part, and
    // 'unspecified' is going to disappear.
    if (!['light', 'dark', 'auto'].includes(next)) {
      throw new TypeError(`setColorScheme(${next})`);
    }
    asked = next === 'auto' ? null : next;
    notify();
  });
};
export const setPhone = (scheme) =>
  act(async () => {
    phone = scheme;
    notify();
  });
// What alerts and lists of Android follow.
export const systemScheme = () => asked ?? phone;
