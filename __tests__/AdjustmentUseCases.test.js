import Adjustment from '../app/domain/entities/Adjustment';
import { createAdjustment } from '../app/application/createAdjustment';
import { updateAdjustment } from '../app/application/updateAdjustment';
import { deleteAdjustment } from '../app/application/deleteAdjustment';
import { getAllAdjustments } from '../app/application/getAllAdjustments';
import { InMemoryAdjustmentRepository } from './helpers/inMemoryRepositories';

const increase = {
  id: 'j1',
  accountId: 'a1',
  amount: 12.5,
  date: '2025-01-01',
};
const decrease = {
  id: 'j2',
  accountId: 'a2',
  amount: -30,
  date: '2025-01-02',
};

const seeded = () =>
  new InMemoryAdjustmentRepository([
    new Adjustment(increase),
    new Adjustment(decrease),
  ]);

describe('Adjustment use cases', () => {
  it('lists no adjustments when the repository is empty', async () => {
    expect(await getAllAdjustments(new InMemoryAdjustmentRepository())).toEqual(
      [],
    );
  });

  it('lists every stored adjustment', async () => {
    expect(await getAllAdjustments(seeded())).toEqual([increase, decrease]);
  });

  it.each([
    ['positive', increase],
    ['negative', decrease],
  ])('creates an Adjustment entity with a %s amount', async (_, data) => {
    const repo = new InMemoryAdjustmentRepository();
    await createAdjustment(repo, data);
    const stored = await repo.getAll();
    expect(stored).toEqual([data]);
    expect(stored[0]).toBeInstanceOf(Adjustment);
  });

  it('updates only the adjustment with that id, with its own fields', async () => {
    const repo = seeded();
    // The list adds `source` to each row.
    const row = { ...decrease, amount: -5, source: 'adjustment' };
    await updateAdjustment(repo, row);
    const stored = await repo.getAll();
    expect(stored).toEqual([increase, { ...decrease, amount: -5 }]);
    expect(stored[1]).toBeInstanceOf(Adjustment);
  });

  it('deletes only the adjustment with the given id', async () => {
    const repo = seeded();
    await deleteAdjustment(repo, increase.id);
    expect(await repo.getAll()).toEqual([decrease]);
  });

  it('changes nothing when deleting an unknown id', async () => {
    const repo = seeded();
    await deleteAdjustment(repo, 'missing');
    expect(await repo.getAll()).toEqual([increase, decrease]);
  });

  it.each([
    ['a string amount', { amount: '12,5' }],
    ['a NaN amount', { amount: NaN }],
    ['an infinite amount', { amount: Infinity }],
    ['a zero amount', { amount: 0 }],
    ['no account', { accountId: undefined }],
    ['no date', { date: undefined }],
  ])(
    'rejects creating or updating an adjustment with %s',
    async (_, change) => {
      const repo = new InMemoryAdjustmentRepository();
      await expect(
        createAdjustment(repo, { ...increase, ...change }),
      ).rejects.toThrow();
      expect(await repo.getAll()).toEqual([]);

      const old = seeded();
      await expect(
        updateAdjustment(old, { ...increase, ...change }),
      ).rejects.toThrow('Ajuste inválido');
      expect(await old.getAll()).toEqual([increase, decrease]);
    },
  );
});
