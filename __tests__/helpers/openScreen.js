import { useLayoutEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { act, create } from 'react-test-renderer';
import { AccountsProvider } from '../../shared/context/AccountsContext';
import { CategoriesProvider } from '../../shared/context/CategoriesContext';
import { FinancialProvider } from '../../shared/context/FinancialContext';
import { ThemeContext } from '../../shared/context/ThemeContext';
import { LIGHT_COLORS } from '../../shared/styles/global';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// The real one, for the hooks that the test file does not mock.
const { NavigationContext } = jest.requireActual('@react-navigation/native');

// What useNavigation() returns; the test file mocks it to read this.
export const navigation = { current: null };

// Apart from the screen, so that setOptions() does not render it again.
function Header({ nav }) {
  const [{ headerTitle, headerRight }, setOptions] = useState({});
  useLayoutEffect(() => {
    nav.setOptions = (next) => setOptions((prev) => ({ ...prev, ...next }));
  }, [nav]);

  return (
    <>
      {typeof headerTitle === 'function' ? headerTitle() : null}
      {headerRight?.()}
    </>
  );
}

const createNavigation = (goBack) => {
  const listeners = { focus: new Set(), blur: new Set() };
  let isFocused = true;
  return {
    navigate: () => {},
    goBack,
    isFocused: () => isFocused,
    addListener: (type, listener) => {
      listeners[type].add(listener);
      return () => listeners[type].delete(listener);
    },
    setFocused: (next) => {
      if (next === isFocused) return;
      isFocused = next;
      listeners[next ? 'focus' : 'blur'].forEach((listener) => listener());
    },
  };
};

function Host({ Screen, params, nav }) {
  const [route] = useState({ params });
  navigation.current = nav;

  return (
    <NavigationContext.Provider value={nav}>
      <Header nav={nav} />
      <Screen navigation={nav} route={route} />
    </NavigationContext.Provider>
  );
}

// Around everything, so that the theme can change with the screens open.
function Theme({ control, children }) {
  const [colors, setColors] = useState(LIGHT_COLORS);
  control.setColors = setColors;
  return <ThemeContext value={colors}>{children}</ThemeContext>;
}

const textOf = (node) => {
  if (node === null) return '';
  if (typeof node === 'string') return node;
  return (node.children || []).map(textOf).join('');
};

const textsIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(textsIn);
  if (!node || typeof node === 'string') return [];
  if (node.type === 'Text') return [textOf(node)];
  return (node.children || []).flatMap(textsIn);
};

// Without the icons, which are characters of the private use area.
const textInside = (instance) =>
  typeof instance === 'string'
    ? instance.replace(/\p{Co}/gu, '')
    : instance.children.map(textInside).join('');

let opened = [];
export const closeScreens = async () => {
  // react-native-modal 13 calls this when it unmounts, and React Native 0.79 no
  // longer has it. Only added here, so that a test in which a screen unmounts
  // the modal fails, as the app would.
  BackHandler.removeEventListener = () => {};
  await act(async () => opened.forEach((screen) => screen.unmount()));
  delete BackHandler.removeEventListener;
  opened = [];
};

// Opens screens with the real contexts over the mocked storage. Several
// screens share the contexts, as they do when stacked in the app.
export const openScreen = async (Screen, params, ...others) => {
  const goBack = jest.fn();
  const navs = [Screen, ...others].map(() => createNavigation(goBack));
  const theme = {};
  let renderer;
  await act(async () => {
    renderer = create(
      <Theme control={theme}>
        <FinancialProvider>
          <AccountsProvider>
            <CategoriesProvider>
              <Host Screen={Screen} params={params} nav={navs[0]} />
              {others.map((Other, i) => (
                <Host key={i} Screen={Other} params={{}} nav={navs[i + 1]} />
              ))}
            </CategoriesProvider>
          </AccountsProvider>
        </FinancialProvider>
      </Theme>,
    );
  });
  opened.push(renderer);

  // By accessibility label or, if none has it, by the whole text it shows. The
  // last one with that text is the button itself, not what wraps it.
  const find = (label) => {
    const buttons = renderer.root.findAll(({ props }) => props.onPress);
    return (
      buttons.find(({ props }) => props.accessibilityLabel === label) ??
      buttons.filter((button) => textInside(button) === label).at(-1)
    );
  };
  const findAll = (label) =>
    renderer.root.findAll(
      (node) => node.props.onPress && textInside(node) === label,
    );
  const findEnabled = (label) => {
    const button = find(label);
    if (!button) throw new Error(`No button "${label}"`);
    if (button.props.disabled) throw new Error(`"${label}" is disabled`);
    return button;
  };
  // By placeholder or accessibility label
  const input = (name) =>
    renderer.root.findAll(
      ({ props }) =>
        [props.placeholder, props.accessibilityLabel].includes(name) &&
        props.onChangeText,
    )[0];

  return {
    goBack,
    // All screens start focused. This leaves only one, by its position, or none.
    focusOnly: (index) =>
      act(async () => navs.forEach((nav, i) => nav.setFocused(i === index))),
    root: renderer.root,
    toJSON: () => renderer.toJSON(),
    setColors: (colors) => act(async () => theme.setColors(colors)),
    texts: () => textsIn(renderer.toJSON()),
    input,
    has: (label) => Boolean(find(label)),
    // As the app would, without the help that closeScreens gives.
    unmount: () => act(async () => renderer.unmount()),
    type: (name, text) => act(async () => input(name).props.onChangeText(text)),
    pick: (testID, value) =>
      act(async () =>
        renderer.root
          .findAll(
            ({ props }) => props.testID === testID && props.onValueChange,
          )[0]
          .props.onValueChange(value),
      ),
    press: async (label) => {
      const button = findEnabled(label);
      await act(async () => button.props.onPress());
    },
    // The same button in every open screen, such as a tab.
    pressInAll: (label) =>
      act(async () => findAll(label).forEach(({ props }) => props.onPress())),
    // All presses arrive before the screen renders again, and what they start
    // may still be running at the end.
    pressWithoutWaiting: async (...labels) => {
      const buttons = labels.map(findEnabled);
      await act(async () => buttons.forEach(({ props }) => props.onPress()));
    },
  };
};

export const settle = (callback = () => {}) =>
  act(async () => {
    callback();
  });
