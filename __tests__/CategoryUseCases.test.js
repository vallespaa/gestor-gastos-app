import Category from '../app/domain/entities/Category';
import { ValidationError } from '../app/domain/errors/ValidationError';
import { createCategory } from '../app/application/createCategory';
import { deleteCategory } from '../app/application/deleteCategory';
import { getAllCategories } from '../app/application/getAllCategories';
import { updateCategory } from '../app/application/updateCategory';
import { DeletionBlockedError } from '../app/domain/errors/DeletionBlockedError';
import {
  InMemoryCategoryRepository,
  InMemoryTransactionRepository,
} from './helpers/inMemoryRepositories';

const food = {
  id: 'c1',
  name: 'Alimentación',
  color: '#ff0000',
  icon: 'cart',
  type: 'GASTOS',
};
const salary = {
  id: 'c2',
  name: 'Salario',
  color: '#00ff00',
  icon: 'cash',
  type: 'INGRESOS',
};

const seeded = () =>
  new InMemoryCategoryRepository([new Category(food), new Category(salary)]);

const withTransactions = (categories, items) => ({
  categories,
  transactions: new InMemoryTransactionRepository(items),
});

const invalidCases = [
  ['an empty name', { name: '' }],
  ['a name with only spaces', { name: '  ' }],
  ['an unknown type', { type: 'OTRO' }],
  ['no type', { type: undefined }],
];

describe('Category use cases', () => {
  it('lists no categories when the repository is empty', async () => {
    expect(await getAllCategories(new InMemoryCategoryRepository())).toEqual(
      [],
    );
  });

  it('lists every stored category', async () => {
    expect(await getAllCategories(seeded())).toEqual([food, salary]);
  });

  it('creates a Category entity with the given data', async () => {
    const repo = new InMemoryCategoryRepository();
    await createCategory(repo, food);
    const stored = await repo.getAll();
    expect(stored).toEqual([food]);
    expect(stored[0]).toBeInstanceOf(Category);
  });

  it('updates only the category with the given id', async () => {
    const repo = seeded();
    const edited = { ...food, name: 'Comida', color: '#0000ff', icon: 'pizza' };
    await updateCategory(repo, edited);
    const stored = await repo.getAll();
    expect(stored).toEqual([edited, salary]);
    expect(stored[0]).toBeInstanceOf(Category);
  });

  it('deletes only the category with the given id', async () => {
    const repo = seeded();
    const other = { id: 't1', category: salary.id };
    await deleteCategory(withTransactions(repo, [other]), food.id);
    expect(await repo.getAll()).toEqual([salary]);
  });

  it('refuses to delete a category with transactions', async () => {
    const repo = seeded();
    const own = { id: 't1', category: food.id };
    await expect(
      deleteCategory(withTransactions(repo, [own]), food.id),
    ).rejects.toThrow(DeletionBlockedError);
    expect(await repo.getAll()).toEqual([food, salary]);
  });

  it('deletes nothing when the transactions cannot be read', async () => {
    const repositories = withTransactions(seeded());
    repositories.transactions.getAll = () =>
      Promise.reject(new Error('disk error'));
    await expect(deleteCategory(repositories, food.id)).rejects.toThrow(
      DeletionBlockedError,
    );
    expect(await repositories.categories.getAll()).toEqual([food, salary]);
  });

  it('changes nothing when the id is unknown', async () => {
    const repo = seeded();
    await updateCategory(repo, { ...food, id: 'missing' });
    await deleteCategory(withTransactions(repo), 'missing');
    expect(await repo.getAll()).toEqual([food, salary]);
  });

  it.each(invalidCases)(
    'rejects creating a category with %s',
    async (_, change) => {
      const repo = new InMemoryCategoryRepository();
      await expect(
        createCategory(repo, { ...food, ...change }),
      ).rejects.toThrow();
      expect(await repo.getAll()).toEqual([]);
    },
  );

  it.each(invalidCases)(
    'rejects updating a category with %s',
    async (_, change) => {
      const repo = seeded();
      await expect(
        updateCategory(repo, { ...food, ...change }),
      ).rejects.toThrow();
      expect(await repo.getAll()).toEqual([food, salary]);
    },
  );

  it.each([
    [{ name: ' ' }, 'Por favor ingresa un nombre para la categoría'],
    [{ type: 'OTRO' }, 'El tipo de la categoría no es válido'],
    [{ id: 'c3' }, 'Ya existe una categoría de gastos con ese nombre'],
    [
      { ...salary, id: 'c3' },
      'Ya existe una categoría de ingresos con ese nombre',
    ],
  ])('says what is wrong with %j', async (change, message) => {
    const repo = seeded();
    const error = await createCategory(repo, { ...food, ...change }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.message).toBe(message);
    expect(await repo.getAll()).toEqual([food, salary]);
  });

  it('rejects a name repeated in the same type, ignoring case and spaces', async () => {
    const other = { ...food, id: 'c3', name: 'Otros' };
    const repo = new InMemoryCategoryRepository([
      new Category(food),
      new Category(other),
    ]);
    const name = ' alimentaCIÓN ';
    await expect(
      createCategory(repo, { ...food, id: 'c4', name }),
    ).rejects.toThrow(ValidationError);
    await expect(updateCategory(repo, { ...other, name })).rejects.toThrow(
      ValidationError,
    );
    expect(await repo.getAll()).toEqual([food, other]);
  });

  it('allows the same name in the other type', async () => {
    const repo = seeded();
    const income = { ...food, id: 'c3', type: 'INGRESOS' };
    await createCategory(repo, income);
    expect(await repo.getAll()).toEqual([food, salary, income]);
  });

  it('can save a category whose name was already repeated', async () => {
    const twin = { ...food, id: 'c3' };
    const repo = new InMemoryCategoryRepository([
      new Category(food),
      new Category(twin),
    ]);
    const edited = { ...twin, color: '#0000ff' };
    await updateCategory(repo, edited);
    expect(await repo.getAll()).toEqual([food, edited]);
  });

  it('rejects moving a category to a type where its name is taken', async () => {
    const income = { ...food, id: 'c3', type: 'INGRESOS' };
    const repo = new InMemoryCategoryRepository([
      new Category(food),
      new Category(income),
    ]);
    await expect(
      updateCategory(repo, { ...income, type: 'GASTOS' }),
    ).rejects.toThrow(ValidationError);
    expect(await repo.getAll()).toEqual([food, income]);
  });
});
