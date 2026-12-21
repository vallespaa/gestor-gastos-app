import Transaction from '../app/domain/entities/Transaction';
import { createTransaction } from '../app/application/createTransaction';
import { deleteTransaction } from '../app/application/deleteTransaction';
import { getAllTransactions } from '../app/application/getAllTransactions';
import { updateTransaction } from '../app/application/updateTransaction';
import { InMemoryTransactionRepository } from './helpers/inMemoryRepositories';

const expense = {
  id: 't1',
  amount: 12.5,
  type: 'GASTOS',
  category: 'c1',
  account: 'a1',
  date: '2025-01-01',
  note: 'Compra',
};
const income = {
  id: 't2',
  amount: 1000,
  type: 'INGRESOS',
  category: 'c2',
  account: 'a1',
  date: '2025-01-02',
  note: 'Nómina',
};

const seeded = () =>
  new InMemoryTransactionRepository([
    new Transaction(expense),
    new Transaction(income),
  ]);

const invalidCases = [
  ['a zero amount', { amount: 0 }],
  ['a string amount', { amount: '10' }],
  ['an unknown type', { type: 'OTRO' }],
  ['no category', { category: undefined }],
  ['no account', { account: undefined }],
  ['no date', { date: undefined }],
];

describe('Transaction use cases', () => {
  it('lists no transactions when the repository is empty', async () => {
    expect(
      await getAllTransactions(new InMemoryTransactionRepository()),
    ).toEqual([]);
  });

  it('lists every stored transaction', async () => {
    expect(await getAllTransactions(seeded())).toEqual([expense, income]);
  });

  it.each([
    ['expense', expense],
    ['income', income],
  ])('creates a Transaction entity for an %s', async (_, data) => {
    const repo = new InMemoryTransactionRepository();
    await createTransaction(repo, data);
    const stored = await repo.getAll();
    expect(stored).toEqual([data]);
    expect(stored[0]).toBeInstanceOf(Transaction);
  });

  it('defaults the note to an empty string', async () => {
    const repo = new InMemoryTransactionRepository();
    await createTransaction(repo, { ...expense, note: undefined });
    expect((await repo.getAll())[0].note).toBe('');
  });

  it('updates only the transaction with the given id', async () => {
    const repo = seeded();
    const edited = { ...expense, amount: 20, note: 'Cena' };
    await updateTransaction(repo, edited);
    const stored = await repo.getAll();
    expect(stored).toEqual([edited, income]);
    expect(stored[0]).toBeInstanceOf(Transaction);
  });

  it('deletes only the transaction with the given id', async () => {
    const repo = seeded();
    await deleteTransaction(repo, expense.id);
    expect(await repo.getAll()).toEqual([income]);
  });

  it('changes nothing when the id is unknown', async () => {
    const repo = seeded();
    await updateTransaction(repo, { ...expense, id: 'missing' });
    await deleteTransaction(repo, 'missing');
    expect(await repo.getAll()).toEqual([expense, income]);
  });

  it.each(invalidCases)(
    'rejects creating a transaction with %s without writing',
    async (_, change) => {
      const repo = new InMemoryTransactionRepository();
      await expect(
        createTransaction(repo, { ...expense, ...change }),
      ).rejects.toThrow('Transacción inválida');
      expect(await repo.getAll()).toEqual([]);
    },
  );

  it.each(invalidCases)(
    'rejects updating a transaction with %s without writing',
    async (_, change) => {
      const repo = seeded();
      await expect(
        updateTransaction(repo, { ...expense, ...change }),
      ).rejects.toThrow('Transacción inválida');
      expect(await repo.getAll()).toEqual([expense, income]);
    },
  );
});
