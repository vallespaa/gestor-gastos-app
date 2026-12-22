import { Alert } from 'react-native';
import Transaction from '../app/domain/entities/Transaction';
import Transfer from '../app/domain/entities/Transfer';
import { useAccounts } from '../shared/context/AccountsContext';
import { useFinancial } from '../shared/context/FinancialContext';
import { useAccountForm } from '../ui/features/accounts/hooks/useAccountForm';

// Render-free: with useState stubbed, the hook can be called as a function.
jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial) => [initial, () => {}],
}));
jest.mock('../shared/context/AccountsContext', () => ({
  useAccounts: jest.fn(),
}));
jest.mock('../shared/context/FinancialContext', () => ({
  useFinancial: jest.fn(),
}));

const card = { id: 'a1', name: 'Tarjeta' };

const transactionIn = (account) =>
  new Transaction({
    id: `tx-${account}`,
    amount: 10,
    type: 'GASTOS',
    category: 'c1',
    account,
    date: '2025-01-01',
  });

const transferBetween = (fromAccountId, toAccountId) =>
  new Transfer({
    id: `tr-${fromAccountId}-${toAccountId}`,
    fromAccountId,
    toAccountId,
    amount: 10,
    date: '2025-01-01',
  });

const adjustments = [
  { id: 'adj1', accountId: 'a1', amount: 5 },
  { id: 'adj2', accountId: 'a1', amount: -2 },
  { id: 'adj3', accountId: 'a2', amount: 7 },
];

// Deletes the card account and returns what was removed, in order.
const deleteCard = async ({ transactions = [], transfers = [] }) => {
  const removed = [];
  useAccounts.mockReturnValue({
    removeAccount: async (id) => removed.push(`account ${id}`),
  });
  useFinancial.mockReturnValue({
    transactions,
    transfers,
    removeAdjustment: async (id) => removed.push(`adjustment ${id}`),
    getAdjustmentsByAccount: (id) =>
      adjustments.filter((a) => a.accountId === id),
    getAccountBalance: () => 0,
  });

  // eslint-disable-next-line react-hooks/rules-of-hooks -- see the useState stub
  await useAccountForm(card, 0, { goBack: () => {} }).handleDelete();
  return removed;
};

describe('useAccountForm handleDelete', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  it('keeps an account that has transactions and shows the warning', async () => {
    const removed = await deleteCard({ transactions: [transactionIn('a1')] });

    expect(removed).toEqual([]);
    expect(Alert.alert.mock.calls).toEqual([
      [
        'No se puede eliminar',
        'Esta cuenta tiene transacciones asociadas. Cámbialas de cuenta o elimínalas antes de eliminar esta cuenta.',
      ],
    ]);
  });

  it.each([
    ['from', transferBetween('a1', 'a2')],
    ['to', transferBetween('a2', 'a1')],
  ])(
    'keeps an account that has transfers %s it and shows the warning',
    async (_direction, transfer) => {
      const removed = await deleteCard({ transfers: [transfer] });

      expect(removed).toEqual([]);
      expect(Alert.alert.mock.calls).toEqual([
        [
          'No se puede eliminar',
          'Esta cuenta tiene transferencias asociadas. Elimina esas transferencias antes de eliminar esta cuenta.',
        ],
      ]);
    },
  );

  it.each([
    ['there are no movements', {}],
    [
      'the movements belong to other accounts',
      {
        transactions: [transactionIn('a2')],
        transfers: [transferBetween('a2', 'a3')],
      },
    ],
  ])(
    'deletes the account after its own adjustments when %s',
    async (_case, movements) => {
      const removed = await deleteCard(movements);

      expect(removed).toEqual([
        'adjustment adj1',
        'adjustment adj2',
        'account a1',
      ]);
      expect(Alert.alert.mock.calls).toEqual([
        ['Éxito', 'Cuenta eliminada correctamente', expect.any(Array)],
      ]);
    },
  );
});
