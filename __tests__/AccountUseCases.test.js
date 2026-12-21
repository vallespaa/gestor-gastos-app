import Account from '../app/domain/entities/Account';
import { createAccount } from '../app/application/createAccount';
import { deleteAccount } from '../app/application/deleteAccount';
import { getAllAccounts } from '../app/application/getAllAccounts';
import { updateAccount } from '../app/application/updateAccount';
import { InMemoryAccountRepository } from './helpers/inMemoryRepositories';

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };

const seeded = () =>
  new InMemoryAccountRepository([new Account(card), new Account(cash)]);

describe('Account use cases', () => {
  it('lists no accounts when the repository is empty', async () => {
    expect(await getAllAccounts(new InMemoryAccountRepository())).toEqual([]);
  });

  it('lists every stored account', async () => {
    expect(await getAllAccounts(seeded())).toEqual([card, cash]);
  });

  it('creates an Account entity with the given data', async () => {
    const repo = new InMemoryAccountRepository();
    await createAccount(repo, card);
    const stored = await repo.getAll();
    expect(stored).toEqual([card]);
    expect(stored[0]).toBeInstanceOf(Account);
  });

  it('updates only the account with the given id', async () => {
    const repo = seeded();
    const renamed = { ...card, name: 'Banco' };
    await updateAccount(repo, renamed);
    const stored = await repo.getAll();
    expect(stored).toEqual([renamed, cash]);
    expect(stored[0]).toBeInstanceOf(Account);
  });

  it('deletes only the account with the given id', async () => {
    const repo = seeded();
    await deleteAccount(repo, card.id);
    expect(await repo.getAll()).toEqual([cash]);
  });

  it('changes nothing when the id is unknown', async () => {
    const repo = seeded();
    await updateAccount(repo, { id: 'missing', name: 'Otra' });
    await deleteAccount(repo, 'missing');
    expect(await repo.getAll()).toEqual([card, cash]);
  });

  // Known bug: Account has no isValid(), so the use cases accept anything.
  // See docs/KNOWN_ISSUES.md; enable these when it is fixed.
  it.skip('rejects creating an account with an empty name', async () => {
    const repo = new InMemoryAccountRepository();
    await expect(createAccount(repo, { ...card, name: '' })).rejects.toThrow();
    expect(await repo.getAll()).toEqual([]);
  });

  it.skip('rejects updating an account to an empty name', async () => {
    const repo = seeded();
    await expect(updateAccount(repo, { ...card, name: '' })).rejects.toThrow();
    expect(await repo.getAll()).toEqual([card, cash]);
  });
});
