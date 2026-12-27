import { useEffect, useState } from 'react';
import { StyleSheet, Text as NativeText } from 'react-native';
import { act, create } from 'react-test-renderer';
import {
  createThemedStyles,
  ThemeContext,
} from '../shared/context/ThemeContext';
import { LIGHT_COLORS } from '../shared/styles/global';
import ThemedText from '../ui/components/ThemedText';
import ThemedTextInput from '../ui/components/ThemedTextInput';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const OTHER_COLORS = Object.fromEntries(
  Object.keys(LIGHT_COLORS).map((name) => [name, `other-${name}`]),
);

const makeStyles = jest.fn((COLORS) => ({ box: { color: COLORS.text } }));
const useStyles = createThemedStyles(makeStyles);

let unmounted;
function Screen() {
  const [typed, setTyped] = useState('');
  useEffect(() => () => (unmounted = true), []);
  return (
    <>
      <ThemedText style={useStyles().box}>título</ThemedText>
      <ThemedText>suelto</ThemedText>
      <ThemedTextInput value={typed} onChangeText={setTyped} />
    </>
  );
}

let renderer;
const show = (colors) => {
  const element = colors ? (
    <ThemeContext.Provider value={colors}>
      <Screen />
    </ThemeContext.Provider>
  ) : (
    <Screen />
  );
  act(() => {
    if (renderer) renderer.update(element);
    else renderer = create(element);
  });
};
const colorOf = (text) =>
  StyleSheet.flatten(
    renderer.root
      .findAllByType(NativeText)
      .find(({ props }) => props.children === text).props.style,
  ).color;
const input = () => renderer.root.findByType(ThemedTextInput).children[0];

beforeEach(() => {
  renderer = undefined;
  unmounted = false;
  makeStyles.mockClear();
});
afterEach(() => act(() => renderer.unmount()));

it('without a provider everything has the light colors', () => {
  show();
  expect(colorOf('título')).toBe(LIGHT_COLORS.text);
  expect(colorOf('suelto')).toBe(LIGHT_COLORS.plainText);
  expect(StyleSheet.flatten(input().props.style).color).toBe(
    LIGHT_COLORS.inputText,
  );
  expect(input().props.placeholderTextColor).toBe(LIGHT_COLORS.placeholder);
});

it('changes every color with the theme and keeps what was typed', () => {
  show(LIGHT_COLORS);
  act(() => input().props.onChangeText('a medias'));
  show(OTHER_COLORS);

  expect(colorOf('título')).toBe('other-text');
  expect(colorOf('suelto')).toBe('other-plainText');
  expect(StyleSheet.flatten(input().props.style).color).toBe('other-inputText');
  expect(input().props.placeholderTextColor).toBe('other-placeholder');
  expect(input().props.value).toBe('a medias');
  expect(unmounted).toBe(false);
});

it('creates the styles once per theme, not on every render', () => {
  const colors = [{ ...LIGHT_COLORS }, { ...OTHER_COLORS }];
  for (const i of [0, 0, 1, 1, 0, 1]) show(colors[i]);
  expect(makeStyles).toHaveBeenCalledTimes(2);
});
