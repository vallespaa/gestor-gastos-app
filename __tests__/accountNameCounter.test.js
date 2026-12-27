import { StyleSheet, Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { LIGHT_COLORS } from '../shared/styles/global';
import AccountNameInput from '../ui/features/accounts/components/AccountNameInput';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const counterColor = (length) => {
  let renderer;
  act(() => {
    renderer = create(<AccountNameInput value={'a'.repeat(length)} />);
  });
  const counter = renderer.root.findAllByType(Text).at(-1);
  const { color } = StyleSheet.flatten(counter.props.style);
  act(() => renderer.unmount());
  return color;
};

it('the counter changes its color when fewer than 5 letters are left', () => {
  expect(LIGHT_COLORS.warning).toBeDefined();
  expect(counterColor(25)).toBe(LIGHT_COLORS.textMuted);
  expect(counterColor(26)).toBe(LIGHT_COLORS.warning);
});
