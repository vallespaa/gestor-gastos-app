import { Alert } from 'react-native';
import { createCategory } from '../app/application/createCategory';
import { updateCategory } from '../app/application/updateCategory';
import Category from '../app/domain/entities/Category';
import { useCategories } from '../shared/context/CategoriesContext';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '../shared/constants/constants';
import { useCategoryForm } from '../ui/features/categories/hooks/useCategoryForm';
import { mountHook } from './helpers/hookState';
import { InMemoryCategoryRepository } from './helpers/inMemoryRepositories';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial) => require('./helpers/hookState').useState(initial),
  useRef: (initial) => require('./helpers/hookState').useRef(initial),
}));
jest.mock('../shared/context/CategoriesContext', () => ({
  useCategories: jest.fn(),
}));

const category = (id, name, type) => ({
  id,
  name,
  type,
  color: '#ff0000',
  icon: 'cart',
});
const food = category('c1', 'Alimentación', 'GASTOS');
const others = category('c2', 'Otros', 'GASTOS');

let repo;
let render;

const open = (editingCategory) => {
  render = mountHook(() => useCategoryForm(editingCategory, {}));
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  repo = new InMemoryCategoryRepository([
    new Category(food),
    new Category(others),
  ]);
  useCategories.mockReturnValue({
    addCategory: (data) => createCategory(repo, data),
    editCategory: (data) => updateCategory(repo, data),
  });
});

afterEach(() => jest.restoreAllMocks());

describe('useCategoryForm handleSave', () => {
  it.each([
    ['new', undefined, ' ', 'Por favor ingresa un nombre para la categoría'],
    ['edited', food, '', 'Por favor ingresa un nombre para la categoría'],
    [
      'new',
      undefined,
      'otros ',
      'Ya existe una categoría de gastos con ese nombre',
    ],
    [
      'edited',
      food,
      'otros ',
      'Ya existe una categoría de gastos con ese nombre',
    ],
  ])(
    'says what is wrong in a %s category and writes nothing',
    async (_, editingCategory, name, message) => {
      open(editingCategory);
      render().setCategoryName(name);
      await render().handleSave();

      expect(Alert.alert.mock.calls).toEqual([['Error', message]]);
      expect(repo.items).toEqual([food, others]);
      expect(render().isBusy).toBe(false);
    },
  );

  it('creates a category whose name exists in the other type', async () => {
    open();
    render().setTab('INGRESOS');
    render().setCategoryName(' Otros ');
    await render().handleSave();

    expect(repo.items[2]).toMatchObject({ name: 'Otros', type: 'INGRESOS' });
    expect(Alert.alert.mock.calls).toEqual([
      ['Éxito', 'Categoría creada correctamente', expect.any(Array)],
    ]);
  });

  it('creates an expense with the first color and icon if none is chosen', async () => {
    open();
    render().setCategoryName('Viajes');
    await render().handleSave();

    expect(repo.items[2]).toMatchObject({
      type: 'GASTOS',
      color: CATEGORY_COLORS[0],
      icon: CATEGORY_ICONS[0],
    });
  });

  it('keeps what is not changed, and trims the name', async () => {
    const salary = category('c3', 'Nómina', 'INGRESOS');
    repo.items.push(salary);
    open(salary);
    render().setCategoryName(' Sueldo ');
    await render().handleSave();

    expect(repo.items[2]).toEqual({ ...salary, name: 'Sueldo' });
  });

  it('changes the color without clashing with itself', async () => {
    open(food);
    render().setSelectedColor('#0000ff');
    await render().handleSave();

    expect(repo.items).toEqual([{ ...food, color: '#0000ff' }, others]);
    expect(Alert.alert.mock.calls).toEqual([
      ['Éxito', 'Categoría actualizada correctamente', expect.any(Array)],
    ]);
  });

  it.each([
    ['No se pudo crear la categoría', undefined],
    ['No se pudo actualizar la categoría', food],
  ])('says "%s" when the storage fails', async (message, editingCategory) => {
    jest.spyOn(repo, 'getAll').mockRejectedValue(new Error('disk full'));
    open(editingCategory);
    render().setCategoryName('Comida');
    await render().handleSave();

    expect(Alert.alert.mock.calls).toEqual([['Error', message]]);
  });
});
