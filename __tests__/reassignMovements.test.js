import { getAccountBalance } from '../app/domain/movements/getAccountBalance';
import {
  countMovements,
  moveMovements,
  removeMovements,
} from '../app/domain/movements/reassignMovements';

const accounts = [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }];
const date = '2025-01-02T10:00:00.000Z';
const transfer = (fromAccountId, toAccountId, amount = 50, id = 'r1') => ({
  id,
  fromAccountId,
  toAccountId,
  amount,
  date,
  note: 'cajero',
});
const lists = (movements) => ({
  accounts,
  transactions: [],
  transfers: [],
  adjustments: [],
  ...movements,
});

afterEach(() => jest.restoreAllMocks());

describe('countMovements', () => {
  it('counts each kind once, without the adjustments of 0 €', () => {
    const movements = lists({
      transactions: [{ account: 'a1' }, { account: 'a2' }, {}],
      transfers: [
        transfer('a1', 'a2'),
        transfer('a2', 'a1'),
        transfer('a2', 'a3'),
      ],
      adjustments: [
        { accountId: 'a1', amount: 0 },
        { accountId: 'a1', amount: -5 },
        { accountId: 'a2', amount: 5 },
      ],
    });
    expect(countMovements('a1', movements)).toBe(4);
  });
});

describe('moveMovements', () => {
  it('only changes the account, also in old and invalid movements', () => {
    const noCategory = { id: 't1', amount: 3, type: 'GASTOS', account: 'a1' };
    const unknown = { ...noCategory, id: 't2', extra: { kept: true } };
    const moved = moveMovements(
      'a1',
      'a2',
      lists({ transactions: [noCategory, unknown] }),
    );
    expect(moved.transactions).toStrictEqual([
      { ...noCategory, account: 'a2' },
      { ...unknown, account: 'a2' },
    ]);
  });

  it.each([
    ['from', transfer('a1', 'a3'), transfer('a2', 'a3')],
    ['to', transfer('a3', 'a1'), transfer('a3', 'a2')],
  ])('keeps a transfer %s it with a third account', (_, before, after) => {
    const moved = moveMovements('a1', 'a2', lists({ transfers: [before] }));
    expect(moved.transfers).toStrictEqual([after]);
  });

  it.each([
    ['going', transfer('a1', 'a2')],
    ['coming', transfer('a2', 'a1')],
  ])('drops a transfer %s between both accounts', (_, between) => {
    const other = transfer('a2', 'a3', 5, 'r2');
    const moved = moveMovements(
      'a1',
      'a2',
      lists({ transfers: [between, other] }),
    );
    expect(moved.transfers).toStrictEqual([other]);
  });

  it('drops an old transfer from the account to itself', () => {
    const moved = moveMovements(
      'a1',
      'a2',
      lists({ transfers: [transfer('a1', 'a1')] }),
    );
    expect(moved.transfers).toStrictEqual([]);
  });

  it('drops the adjustments of 0 € of that account and no others', () => {
    const others = { id: 'j2', accountId: 'a2', amount: 0 };
    const moved = moveMovements(
      'a1',
      'a2',
      lists({
        adjustments: [{ id: 'j1', accountId: 'a1', amount: 0 }, others],
      }),
    );
    expect(moved.adjustments).toStrictEqual([others]);
  });
});

describe('removeMovements', () => {
  const adjustmentsFor = (...transfers) =>
    removeMovements('a1', lists({ transfers })).adjustments;

  it.each([
    ['received', transfer('a1', 'a2'), 50],
    ['sent', transfer('a2', 'a1'), -50],
  ])('leaves what the other account had %s', (_, own, amount) => {
    expect(adjustmentsFor(own)).toStrictEqual([
      { id: expect.any(String), accountId: 'a2', amount, date },
    ]);
  });

  // Added as text, it would be joined to the balance: "10" + "12.5".
  it.each([
    [transfer('a1', 'a2', '12.5'), 12.5],
    [transfer('a2', 'a1', '12.5'), -12.5],
  ])('stores a number for an old amount stored as text', (old, amount) => {
    const before = lists({
      transfers: [old],
      adjustments: [{ id: 'j1', accountId: 'a2', amount: 10, date }],
    });
    const after = removeMovements('a1', before);
    expect(after.adjustments[1].amount).toBe(amount);
    expect(getAccountBalance('a2', after)).toBe(10 + amount);
    expect(getAccountBalance('a2', before)).toBe(10 + amount);
  });

  it.each(['abc', null, 0])('leaves nothing for an amount of %p', (amount) => {
    expect(adjustmentsFor(transfer('a1', 'a2', amount))).toStrictEqual([]);
  });

  it('leaves nothing if the other account does not exist', () => {
    expect(
      adjustmentsFor(transfer('a1', 'gone'), transfer('gone', 'a1')),
    ).toStrictEqual([]);
  });

  it('leaves nothing for an old transfer from the account to itself', () => {
    expect(adjustmentsFor(transfer('a1', 'a1'))).toStrictEqual([]);
  });

  it('leaves nothing for a transfer between other accounts', () => {
    const { transfers, adjustments } = removeMovements(
      'a1',
      lists({ transfers: [transfer('a2', 'a3')] }),
    );
    expect(transfers).toStrictEqual([transfer('a2', 'a3')]);
    expect(adjustments).toStrictEqual([]);
  });

  it('never repeats an id, not even one already stored', () => {
    jest.spyOn(Date, 'now').mockReturnValue(1000);
    const { adjustments } = removeMovements(
      'a1',
      lists({
        transactions: [{ id: 1000, account: 'a2' }], // old ids can be numbers
        transfers: [
          transfer('a1', 'a2', 1, 'r1'),
          transfer('a1', 'a2', 2, 'r2'),
          transfer('a3', 'a1', 3, 'r3'),
          transfer('a2', 'a3', 4, '1003'),
        ],
        adjustments: [{ id: '1002', accountId: 'a2', amount: 1 }],
      }),
    );
    expect(adjustments.map(({ id }) => id)).toStrictEqual([
      '1002',
      '1001',
      '1004',
      '1005',
    ]);
  });
});
