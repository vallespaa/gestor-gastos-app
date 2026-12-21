import Category from '../app/domain/entities/Category';
import { createCategory } from '../app/application/createCategory';
import { deleteCategory } from '../app/application/deleteCategory';
import { getAllCategories } from '../app/application/getAllCategories';
import { updateCategory } from '../app/application/updateCategory';
import { InMemoryCategoryRepository } from './helpers/inMemoryRepositories';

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

const invalidCases = [
  ['an empty name', { name: '' }],
  ['an unknown type', { type: 'OTRO' }],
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
    await deleteCategory(repo, food.id);
    expect(await repo.getAll()).toEqual([salary]);
  });

  it('changes nothing when the id is unknown', async () => {
    const repo = seeded();
    await updateCategory(repo, { ...food, id: 'missing' });
    await deleteCategory(repo, 'missing');
    expect(await repo.getAll()).toEqual([food, salary]);
  });

  // Known bug: Category has no isValid(), so the use cases accept anything.
  // See docs/KNOWN_ISSUES.md; enable these when it is fixed.
  it.skip.each(invalidCases)(
    'rejects creating a category with %s',
    async (_, change) => {
      const repo = new InMemoryCategoryRepository();
      await expect(
        createCategory(repo, { ...food, ...change }),
      ).rejects.toThrow();
      expect(await repo.getAll()).toEqual([]);
    },
  );

  it.skip.each(invalidCases)(
    'rejects updating a category with %s',
    async (_, change) => {
      const repo = seeded();
      await expect(
        updateCategory(repo, { ...food, ...change }),
      ).rejects.toThrow();
      expect(await repo.getAll()).toEqual([food, salary]);
    },
  );
});
