import Account from '../app/domain/entities/Account';
import { ValidationError } from '../app/domain/errors/ValidationError';
import { createAccount } from '../app/application/createAccount';
import { MOVEMENTS, deleteAccount } from '../app/application/deleteAccount';
import { getAccountDeletion } from '../app/application/getAccountDeletion';
import { getAllAccounts } from '../app/application/getAllAccounts';
import { updateAccount } from '../app/application/updateAccount';
import { DeletionBlockedError } from '../app/domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../app/domain/errors/DeletionOutdatedError';
import {
  InMemoryAccountRepository,
  InMemoryAdjustmentRepository,
  InMemoryTransactionRepository,
  InMemoryTransferRepository,
} from './helpers/inMemoryRepositories';

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };

const seeded = () =>
  new InMemoryAccountRepository([new Account(card), new Account(cash)]);

const withMovements = (
  accounts,
  { transactions, transfers, adjustments } = {},
) => {
  const movements = {
    transactions: new InMemoryTransactionRepository(transactions),
    transfers: new InMemoryTransferRepository(transfers),
    adjustments: new InMemoryAdjustmentRepository(adjustments),
  };
  accounts.movements = movements;
  return { accounts, ...movements };
};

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
    await deleteAccount(withMovements(repo), card.id);
    expect(await repo.getAll()).toEqual([cash]);
  });

  const inUse = [
    ['transactions', { transactions: [{ id: 't1', account: card.id }] }],
    [
      'transfers from it',
      { transfers: [{ fromAccountId: card.id, toAccountId: cash.id }] },
    ],
    [
      'transfers to it',
      { transfers: [{ fromAccountId: cash.id, toAccountId: card.id }] },
    ],
    [
      'a balance',
      { adjustments: [{ id: 'j1', accountId: card.id, amount: 5 }] },
    ],
  ];

  const NOT_CHOSEN =
    'Esta cuenta tiene movimientos. Elige si moverlos a otra cuenta o borrarlos.';
  const NO_DESTINATION =
    'La cuenta elegida para los movimientos no existe, así que no se ha borrado.';

  const itemsOf = ({ accounts, transactions, transfers, adjustments }) =>
    [accounts, transactions, transfers, adjustments].map(({ items }) => items);

  it.each(
    inUse.flatMap(([name, movements]) =>
      [
        ['nothing said about them', undefined, NOT_CHOSEN],
        ['an unknown choice', { movements: 'otra' }, NOT_CHOSEN],
        ['no destination', { movements: MOVEMENTS.MOVE }, NO_DESTINATION],
        [
          'a destination that does not exist',
          { movements: MOVEMENTS.MOVE, toAccountId: 'missing' },
          NO_DESTINATION,
        ],
        [
          'itself as destination',
          { movements: MOVEMENTS.MOVE, toAccountId: card.id },
          NO_DESTINATION,
        ],
      ].map(([choiceName, ...rest]) => [name, choiceName, movements, ...rest]),
    ),
  )(
    'refuses to delete an account with %s and %s',
    async (_name, _choiceName, movements, choice, message) => {
      const repositories = withMovements(seeded(), movements);
      const before = itemsOf(repositories);
      await expect(
        deleteAccount(repositories, card.id, choice),
      ).rejects.toThrow(new DeletionBlockedError(message));
      expect(itemsOf(repositories)).toEqual(before);
    },
  );

  it('deletes the adjustments of 0 € of the account and no others', async () => {
    const other = { id: 'j2', accountId: cash.id, amount: 0 };
    const repositories = withMovements(seeded(), {
      adjustments: [{ id: 'j1', accountId: card.id, amount: 0 }, other],
    });
    await deleteAccount(repositories, card.id);
    expect(repositories.adjustments.items).toEqual([other]);
  });

  it('deletes nothing if anything stored changed since it was asked', async () => {
    const repositories = withMovements(seeded());
    const { version } = await getAccountDeletion(repositories, card.id);
    repositories.adjustments.items = [
      { id: 'j1', accountId: cash.id, amount: 1 },
    ];
    await expect(
      deleteAccount(repositories, card.id, { version }),
    ).rejects.toThrow(DeletionOutdatedError);
    expect(repositories.accounts.items).toEqual([card, cash]);
  });

  it('does not ask about an account that no longer exists', async () => {
    await expect(
      getAccountDeletion(withMovements(seeded()), 'missing'),
    ).rejects.toThrow(new DeletionBlockedError('Esta cuenta ya no existe.'));
  });

  it('is not stopped by transactions without an account', async () => {
    const repo = seeded();
    const movements = { transactions: [{ id: 't1', amount: 5 }] };
    await deleteAccount(withMovements(repo, movements), card.id);
    expect(await repo.getAll()).toEqual([cash]);
  });

  it.each(['transactions', 'transfers', 'adjustments'])(
    'deletes nothing when the %s cannot be read',
    async (key) => {
      const repositories = withMovements(seeded());
      repositories[key].getAll = () => Promise.reject(new Error('disk error'));
      await expect(deleteAccount(repositories, card.id)).rejects.toThrow(
        DeletionBlockedError,
      );
      expect(await repositories.accounts.getAll()).toEqual([card, cash]);
    },
  );

  it('changes nothing when the id is unknown', async () => {
    const repo = seeded();
    await updateAccount(repo, { id: 'missing', name: 'Otra' });
    await deleteAccount(withMovements(repo), 'missing');
    expect(await repo.getAll()).toEqual([card, cash]);
  });

  it.each([
    ['moving', { movements: MOVEMENTS.MOVE, toAccountId: cash.id }],
    ['deleting', { movements: MOVEMENTS.DELETE }],
  ])(
    'writes nothing when %s the movements of an account that no longer exists',
    async (_name, choice) => {
      const repositories = withMovements(seeded(), {
        transactions: [{ id: 't1', account: 'gone', amount: 5 }],
        transfers: [
          { id: 'r1', fromAccountId: 'gone', toAccountId: cash.id, amount: 5 },
        ],
        adjustments: [{ id: 'j1', accountId: 'gone', amount: 5 }],
      });
      const before = itemsOf(repositories);
      const write = jest.spyOn(
        repositories.accounts,
        'deleteAndReplaceMovements',
      );
      await deleteAccount(repositories, 'gone', choice);
      expect(write).not.toHaveBeenCalled();
      expect(itemsOf(repositories)).toEqual(before);
    },
  );

  it('rejects creating an account with an empty name', async () => {
    const repo = new InMemoryAccountRepository();
    await expect(createAccount(repo, { ...card, name: '' })).rejects.toThrow();
    expect(await repo.getAll()).toEqual([]);
  });

  it('rejects updating an account to an empty name', async () => {
    const repo = seeded();
    await expect(updateAccount(repo, { ...card, name: '' })).rejects.toThrow();
    expect(await repo.getAll()).toEqual([card, cash]);
  });

  it('rejects a name with only spaces and says the name is missing', async () => {
    const repo = seeded();
    const message = 'Por favor ingresa un nombre para la cuenta';
    await expect(createAccount(repo, { id: 'a3', name: '  ' })).rejects.toThrow(
      message,
    );
    await expect(updateAccount(repo, { ...card, name: '  ' })).rejects.toThrow(
      message,
    );
    expect(await repo.getAll()).toEqual([card, cash]);
  });

  it.each(['Tarjeta', 'tarJETA', '  Tarjeta '])(
    'rejects the repeated name "%s"',
    async (name) => {
      const repo = seeded();
      await expect(createAccount(repo, { id: 'a3', name })).rejects.toThrow(
        'Ya existe una cuenta con ese nombre',
      );
      await expect(updateAccount(repo, { ...cash, name })).rejects.toThrow(
        'Ya existe una cuenta con ese nombre',
      );
      expect(await repo.getAll()).toEqual([card, cash]);
    },
  );

  it('compares with stored names that have other case or spaces', async () => {
    const stored = new Account({ id: 'a1', name: ' TARJETA ' });
    const repo = new InMemoryAccountRepository([stored]);
    await expect(
      createAccount(repo, { id: 'a3', name: 'Tarjeta' }),
    ).rejects.toThrow(ValidationError);
    expect(await repo.getAll()).toEqual([stored]);
  });

  it('treats names that differ in accents as different', async () => {
    const repo = new InMemoryAccountRepository([
      new Account({ id: 'a1', name: 'Nómina' }),
    ]);
    await createAccount(repo, { id: 'a2', name: 'Nomina' });
    expect(await repo.getAll()).toHaveLength(2);
  });

  it('does not clash with itself when only the case changes', async () => {
    const repo = seeded();
    await updateAccount(repo, { ...card, name: 'TARJETA' });
    expect(await repo.getAll()).toEqual([{ ...card, name: 'TARJETA' }, cash]);
  });

  it('can save an account whose name was already repeated', async () => {
    const twin = { id: 'a3', name: 'tarjeta ' };
    const repo = new InMemoryAccountRepository([
      new Account(card),
      new Account(twin),
    ]);
    await updateAccount(repo, { ...twin, name: 'tarjeta' });
    expect(await repo.getAll()).toEqual([card, { ...twin, name: 'tarjeta' }]);
  });

  it('works next to a stored account without name', async () => {
    const nameless = new Account({ id: 'a0' });
    const repo = new InMemoryAccountRepository([nameless]);
    await createAccount(repo, card);
    expect(await repo.getAll()).toEqual([nameless, card]);
  });
});
