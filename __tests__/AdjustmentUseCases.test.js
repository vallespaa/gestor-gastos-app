import Adjustment from '../app/domain/entities/Adjustment';
import { createAdjustment } from '../app/application/createAdjustment';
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

// There is no updateAdjustment use case (see docs/KNOWN_ISSUES.md).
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

  // Known bug: Adjustment has no isValid(), so the use case accepts anything.
  // See docs/KNOWN_ISSUES.md; enable this when it is fixed.
  it.skip.each([
    ['a string amount', { amount: '12,5' }],
    ['a NaN amount', { amount: NaN }],
    ['no account', { accountId: undefined }],
  ])('rejects creating an adjustment with %s', async (_, change) => {
    const repo = new InMemoryAdjustmentRepository();
    await expect(
      createAdjustment(repo, { ...increase, ...change }),
    ).rejects.toThrow();
    expect(await repo.getAll()).toEqual([]);
  });
});
