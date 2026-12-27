import { StyleSheet } from 'react-native';
import { act, create } from 'react-test-renderer';
import { ThemeContext } from '../shared/context/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import CategorySelector from '../ui/components/CategorySelector';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const categories = ['Comida', 'Ocio'].map((name) => ({
  id: name,
  name,
  color: '#DC2626',
  icon: 'cart-outline',
}));

let renderer;
afterEach(() => act(async () => renderer.unmount()));

// Or the row would move when choosing one.
it.each([
  ['light', LIGHT_COLORS, 3],
  ['dark', DARK_COLORS, 1],
])('the chosen one is as big as the rest in %s', async (_, colors, thin) => {
  await act(async () => {
    renderer = create(
      <ThemeContext.Provider value={colors}>
        <CategorySelector categories={categories} selectedCategory="Comida" />
      </ThemeContext.Provider>,
    );
  });
  const styleOf = (name) =>
    StyleSheet.flatten(
      renderer.root.find(
        ({ type, props }) =>
          typeof type === 'string' && props.accessibilityLabel === name,
      ).props.style,
    );
  const outside = ({ padding, borderWidth }) => padding + borderWidth;
  const chosen = styleOf('Comida');
  const other = styleOf('Ocio');

  expect(chosen.borderWidth).toBe(3);
  expect(other.borderWidth).toBe(thin);
  expect(outside(other)).toBe(outside(chosen));
});
