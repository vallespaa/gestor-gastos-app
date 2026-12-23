import { useLayoutEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { act, create } from 'react-test-renderer';
import { AccountsProvider } from '../../shared/context/AccountsContext';
import { CategoriesProvider } from '../../shared/context/CategoriesContext';
import { FinancialProvider } from '../../shared/context/FinancialContext';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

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

function Host({ Screen, params, goBack }) {
  const [nav] = useState(() => ({ navigate: () => {}, goBack }));
  const [route] = useState({ params });
  navigation.current = nav;

  return (
    <>
      <Header nav={nav} />
      <Screen navigation={nav} route={route} />
    </>
  );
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
  let renderer;
  await act(async () => {
    renderer = create(
      <FinancialProvider>
        <AccountsProvider>
          <CategoriesProvider>
            <Host Screen={Screen} params={params} goBack={goBack} />
            {others.map((Other, i) => (
              <Host key={i} Screen={Other} params={{}} goBack={goBack} />
            ))}
          </CategoriesProvider>
        </AccountsProvider>
      </FinancialProvider>,
    );
  });
  opened.push(renderer);

  const find = (label) =>
    renderer.root.findAll(
      ({ props }) => props.accessibilityLabel === label && props.onPress,
    )[0];
  // By placeholder or accessibility label
  const input = (name) =>
    renderer.root.findAll(
      ({ props }) =>
        [props.placeholder, props.accessibilityLabel].includes(name) &&
        props.onChangeText,
    )[0];

  return {
    goBack,
    texts: () => textsIn(renderer.toJSON()),
    input,
    has: (label) => Boolean(find(label)),
    type: (name, text) => act(async () => input(name).props.onChangeText(text)),
    press: async (label) => {
      const button = find(label);
      if (!button) throw new Error(`No button "${label}"`);
      if (button.props.disabled) throw new Error(`"${label}" is disabled`);
      await act(async () => button.props.onPress());
    },
  };
};

export const settle = (callback = () => {}) =>
  act(async () => {
    callback();
  });
