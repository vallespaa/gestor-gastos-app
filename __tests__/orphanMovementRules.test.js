import { getAccountBalance } from '../app/domain/movements/getAccountBalance';
import {
  moveOrphans,
  removeOrphans,
  summarizeOrphans,
} from '../app/domain/movements/orphanMovements';

const accounts = [{ id: 'a1' }, { id: 'a2' }];
const date = '2025-01-02T10:00:00.000Z';
const transaction = (account, amount = 30, type = 'GASTOS') => ({
  id: 't1',
  amount,
  type,
  account,
  date,
});
const transfer = (fromAccountId, toAccountId, amount = 50) => ({
  id: 'r1',
  fromAccountId,
  toAccountId,
  amount,
  date,
  note: 'cajero',
});
const adjustment = (accountId, amount = 7) => ({
  id: 'j1',
  accountId,
  amount,
  date,
});
const lists = (movements) => ({
  accounts,
  transactions: [],
  transfers: [],
  adjustments: [],
  ...movements,
});
// The two totals of the app: the header ignores the transfers.
const appTotal = ({ transactions, adjustments }) =>
  transactions.reduce(
    (acc, t) => (t.type === 'INGRESOS' ? acc + t.amount : acc - t.amount),
    0,
  ) + adjustments.reduce((acc, a) => acc + a.amount, 0);
const accountsTotal = (stored) =>
  accounts.reduce((acc, { id }) => acc + getAccountBalance(id, stored), 0);

// JSON is what is stored: it would hide neither the inner id nor a gap.
const asStored = (value) => JSON.parse(JSON.stringify(value));
const { accounts: _accounts, ...empty } = lists();

const missing = [
  ['an empty account', ''],
  ['a null account', null],
  ['an undefined account', undefined],
  ['a deleted account', 'gone'],
];

describe.each(missing)('with %s', (_case, id) => {
  it.each([
    ['an expense', { transactions: [transaction(id)] }, -30],
    ['an income', { transactions: [transaction(id, 30, 'INGRESOS')] }, 30],
    ['an adjustment', { adjustments: [adjustment(id)] }, 7],
    ['a transfer from it', { transfers: [transfer(id, 'a2')] }, -50],
    ['a transfer to it', { transfers: [transfer('a2', id)] }, 50],
  ])('counts and sums %s', (_kind, movements, balance) => {
    const stored = lists(movements);
    expect(summarizeOrphans(stored)).toEqual({
      movementCount: 1,
      lostTransferCount: 0,
      balance,
    });
    expect(balance).toBe(appTotal(stored) - accountsTotal(stored));
  });

  it('moves a transaction and an adjustment', () => {
    const stored = lists({
      transactions: [transaction(id)],
      adjustments: [adjustment(id)],
    });
    expect(asStored(moveOrphans('a1', stored))).toEqual({
      transactions: [transaction('a1')],
      transfers: [],
      adjustments: [adjustment('a1')],
    });
    expect(removeOrphans(stored)).toStrictEqual(empty);
  });

  it.each([
    ['from it', transfer(id, 'a2'), transfer('a1', 'a2'), 50],
    ['to it', transfer('a2', id), transfer('a2', 'a1'), -50],
  ])('resolves a transfer %s', (_side, orphan, moved, effect) => {
    const stored = lists({ transfers: [orphan] });
    expect(asStored(moveOrphans('a1', stored)).transfers).toEqual([moved]);
    // Moved to the other account of the transfer, it goes.
    expect(moveOrphans('a2', stored)).toStrictEqual(empty);
    expect(removeOrphans(stored)).toStrictEqual({
      ...empty,
      adjustments: [
        { id: expect.any(String), accountId: 'a2', amount: effect, date },
      ],
    });
  });

  it.each([
    ['itself', id],
    ['another one that does not exist', 'gone2'],
  ])('sums 0 in a transfer to %s', (_other, otherId) => {
    const stored = lists({ transfers: [transfer(id, otherId)] });
    expect(summarizeOrphans(stored)).toEqual({
      movementCount: 1,
      lostTransferCount: 1,
      balance: 0,
    });
    expect(moveOrphans('a1', stored)).toStrictEqual(empty);
    expect(removeOrphans(stored)).toStrictEqual(empty);
  });

  it('drops an adjustment of 0 € without counting it', () => {
    const stored = lists({ adjustments: [adjustment(id, 0)] });
    expect(summarizeOrphans(stored).movementCount).toBe(0);
    expect(moveOrphans('a1', stored)).toStrictEqual(empty);
    expect(removeOrphans(stored)).toStrictEqual(empty);
  });
});

it('treats a missing field as no account', () => {
  const { account: _a, ...noAccount } = transaction();
  const { accountId: _b, ...noAccountId } = adjustment();
  const { fromAccountId: _c, ...noOrigin } = transfer('', 'a2');
  const { toAccountId: _d, ...noDestination } = transfer('a2', '');
  const stored = lists({
    transactions: [noAccount],
    transfers: [noOrigin, noDestination],
    adjustments: [noAccountId],
  });
  expect(summarizeOrphans(stored)).toEqual({
    movementCount: 4,
    lostTransferCount: 0,
    balance: -23,
  });
  expect(moveOrphans('a1', stored)).toEqual({
    transactions: [transaction('a1')],
    transfers: [transfer('a1', 'a2'), transfer('a2', 'a1')],
    adjustments: [adjustment('a1')],
  });
});

it('finds nothing when every movement has an account', () => {
  const stored = lists({
    transactions: [transaction('a1')],
    transfers: [transfer('a1', 'a2'), transfer('a1', 'a1')],
    adjustments: [adjustment('a2')],
  });
  expect(summarizeOrphans(stored)).toEqual({
    movementCount: 0,
    lostTransferCount: 0,
    balance: 0,
  });
  const { accounts: _all, ...movements } = stored;
  expect(moveOrphans('a1', stored)).toStrictEqual(movements);
  expect(removeOrphans(stored)).toStrictEqual(movements);
});

// The inner id is never the one of an account, whatever its id is.
it('does not mix them with an account of any stored id', () => {
  const ids = ['sin cuenta', 'Symbol(sin cuenta)', 'undefined', 'null'];
  const stored = {
    ...lists({ transactions: [...ids, 'gone'].map((id) => transaction(id)) }),
    accounts: ids.map((id) => ({ id })),
  };
  expect(summarizeOrphans(stored)).toEqual({
    movementCount: 1,
    lostTransferCount: 0,
    balance: -30,
  });
  expect(removeOrphans(stored).transactions).toStrictEqual(
    ids.map((id) => transaction(id)),
  );
});
