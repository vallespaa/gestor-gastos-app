import { MOVEMENTS } from '../app/application/deleteAccount';
import { getOrphanMovements } from '../app/application/getOrphanMovements';
import { resolveOrphanMovements } from '../app/application/resolveOrphanMovements';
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
const orphan = { id: 't1', amount: 12.5, type: 'GASTOS' };
const received = {
  id: 'r1',
  fromAccountId: 'gone',
  toAccountId: 'a2',
  amount: 50,
  date: 1,
};
const between = { ...received, id: 'r2', toAccountId: 'gone2' };

const seeded = (accounts = [card, cash]) => {
  const movements = {
    transactions: new InMemoryTransactionRepository([orphan]),
    transfers: new InMemoryTransferRepository([received, between]),
    adjustments: new InMemoryAdjustmentRepository([
      { id: 'j1', accountId: 'a1', amount: 100 },
    ]),
  };
  return {
    accounts: new InMemoryAccountRepository(accounts, movements),
    ...movements,
  };
};
const itemsOf = (repositories) =>
  Object.values(repositories).map(({ items }) => items);

it('says what each choice would change', async () => {
  const repositories = seeded();
  const before = itemsOf(repositories);
  expect(await getOrphanMovements(repositories)).toEqual({
    version: expect.any(String),
    movementCount: 3,
    lostTransferCount: 1,
    balance: -62.5,
    total: 150,
    appTotal: 87.5,
    destinations: [
      {
        id: 'a1',
        name: 'Tarjeta',
        balance: 100,
        balanceAfter: 37.5,
        totalAfter: 87.5,
      },
      {
        id: 'a2',
        name: 'Efectivo',
        balance: 50,
        balanceAfter: -12.5,
        totalAfter: 87.5,
      },
    ],
  });
  expect(itemsOf(repositories)).toEqual(before);
});

const NOT_CHOSEN = 'Elige si mover los movimientos a una cuenta o borrarlos.';
const NO_DESTINATION =
  'La cuenta elegida para los movimientos no existe, así que no se han movido.';

it.each([
  ['nothing chosen', undefined, NOT_CHOSEN],
  ['an unknown choice', { movements: 'otra' }, NOT_CHOSEN],
  ['no destination', { movements: MOVEMENTS.MOVE }, NO_DESTINATION],
  [
    'a destination that does not exist',
    { movements: MOVEMENTS.MOVE, toAccountId: 'gone' },
    NO_DESTINATION,
  ],
])('changes nothing with %s', async (_case, choice, message) => {
  const repositories = seeded();
  const before = itemsOf(repositories);
  await expect(resolveOrphanMovements(repositories, choice)).rejects.toThrow(
    new DeletionBlockedError(message),
  );
  expect(itemsOf(repositories)).toEqual(before);
});

it.each([
  ['moves', { movements: MOVEMENTS.MOVE, toAccountId: 'a1' }],
  ['deletes', { movements: MOVEMENTS.DELETE }],
])('%s only what was asked about', async (_case, choice) => {
  const repositories = seeded();
  const { version } = await getOrphanMovements(repositories);
  const more = [orphan, { ...orphan, id: 't2' }];
  repositories.transactions.items = more;
  await expect(
    resolveOrphanMovements(repositories, { ...choice, version }),
  ).rejects.toThrow(DeletionOutdatedError);
  expect(repositories.transactions.items).toEqual(more);

  await resolveOrphanMovements(repositories, choice);
  expect((await getOrphanMovements(repositories)).movementCount).toBe(0);
});

it('does not resolve them if a transfer changed after asking', async () => {
  const repositories = seeded();
  const { version } = await getOrphanMovements(repositories);
  const changed = [{ ...received, amount: 75 }, between];
  repositories.transfers.items = changed;
  await expect(
    resolveOrphanMovements(repositories, {
      movements: MOVEMENTS.DELETE,
      version,
    }),
  ).rejects.toThrow(DeletionOutdatedError);
  expect(repositories.transfers.items).toEqual(changed);
});
