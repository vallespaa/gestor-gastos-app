import Transaction from '../app/domain/entities/Transaction';
import Transfer from '../app/domain/entities/Transfer';
import {
  ACCOUNT_USAGE,
  getAccountUsage,
} from '../ui/features/accounts/utils/getAccountUsage';

const transaction = new Transaction({ id: 'tx1', account: 'a1' });
const transfer = new Transfer({
  id: 'tr1',
  fromAccountId: 'a2',
  toAccountId: 'a3',
});

const usage = (accountId, transactions, transfers) =>
  getAccountUsage(accountId, { transactions, transfers });

describe('getAccountUsage', () => {
  it('finds the transactions of the account', () => {
    expect(usage('a1', [transaction], [])).toBe(ACCOUNT_USAGE.TRANSACTIONS);
  });

  it.each(['a2', 'a3'])('finds the transfers from or to %s', (accountId) => {
    expect(usage(accountId, [], [transfer])).toBe(ACCOUNT_USAGE.TRANSFERS);
  });

  it('reports transactions first when there are both', () => {
    const own = new Transfer({ fromAccountId: 'a1', toAccountId: 'a2' });
    expect(usage('a1', [transaction], [own])).toBe(ACCOUNT_USAGE.TRANSACTIONS);
  });

  it('returns null when only other accounts have movements', () => {
    expect(usage('a4', [transaction], [transfer])).toBeNull();
  });

  it('returns null when there are no movements', () => {
    expect(usage('a1', [], [])).toBeNull();
  });
});
