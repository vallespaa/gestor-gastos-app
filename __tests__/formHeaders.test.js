import { useAccountFormHeader } from '../ui/features/accounts/hooks/useAccountFormHeader';
import { useCategoryFormHeader } from '../ui/features/categories/hooks/useCategoryFormHeader';

let mockEffect;
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useLayoutEffect: (effect) => (mockEffect = effect),
  useContext: (context) => context._currentValue,
}));

const saveButton = (useHeader, isLoading, isEditing = false) => {
  const onSave = jest.fn();
  const navigation = { setOptions: jest.fn() };
  // eslint-disable-next-line react-hooks/rules-of-hooks -- see the useLayoutEffect stub
  useHeader({ navigation, isEditing, isLoading, onSave });
  mockEffect();
  const { headerRight, headerTitle } = navigation.setOptions.mock.calls[0][0];
  return { props: headerRight().props, onSave, headerTitle };
};

// The button must stay active without a name, or its warning is never shown.
describe.each([
  ['account', useAccountFormHeader],
  ['category', useCategoryFormHeader],
])('save button of the %s form', (_, useHeader) => {
  it('is only disabled while saving', () => {
    const { props, onSave } = saveButton(useHeader, false);
    expect(props.disabled).toBe(false);
    expect(props.onPress).toBe(onSave);
    expect(saveButton(useHeader, true).props.disabled).toBe(true);
  });
});

it.each([
  ['account', useAccountFormHeader, 'Nueva Cuenta', 'Editar Cuenta'],
  ['category', useCategoryFormHeader, 'Nueva Categoría', 'Editar Categoría'],
])('the title of the %s form says what it does', (_, useHeader, add, edit) => {
  expect(saveButton(useHeader, false).headerTitle).toBe(add);
  expect(saveButton(useHeader, false, true).headerTitle).toBe(edit);
});
