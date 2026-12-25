import { getAccountBalance } from '../app/domain/movements/getAccountBalance';

const none = { transactions: [], transfers: [], adjustments: [] };

it('adds the income and subtracts the expenses', () => {
  const transactions = [
    { type: 'INGRESOS', account: 'a1', amount: 100 },
    { type: 'GASTOS', account: 'a1', amount: 30 },
  ];
  expect(getAccountBalance('a1', { ...none, transactions })).toBe(70);
});
