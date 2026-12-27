import {
  nameAdjustment,
  nameTransaction,
  nameTransfer,
} from '../ui/features/transactions/utils/movementNames';

const food = { name: 'Alimentación' };
const card = { name: 'Tarjeta' };
const savings = { name: 'Ahorro' };

it.each([
  ['GASTOS', food, card, 'Alimentación, gasto, 12.50 €'],
  ['INGRESOS', food, card, 'Alimentación, ingreso, 12.50 €'],
  ['GASTOS', food, undefined, 'Alimentación, gasto, 12.50 €, sin cuenta'],
  ['GASTOS', undefined, card, 'Sin categoría, gasto, 12.50 €'],
])('a transaction of %s: %#', (type, category, account, name) => {
  expect(nameTransaction({ type, amount: 12.5 }, category, account)).toBe(name);
});

it.each([
  [card, savings, 'Transferencia de Tarjeta a Ahorro, 200.00 €'],
  [
    undefined,
    savings,
    'Transferencia a Ahorro, sin cuenta de origen, 200.00 €',
  ],
  [
    card,
    undefined,
    'Transferencia de Tarjeta, sin cuenta de destino, 200.00 €',
  ],
  [undefined, undefined, 'Transferencia sin cuentas, 200.00 €'],
])('a transfer: %#', (from, to, name) => {
  expect(nameTransfer({ amount: 200 }, from, to)).toBe(name);
});

it.each([
  [-3.5, card, 'Ajuste de Tarjeta, menos 3.50 €'],
  [3.5, card, 'Ajuste de Tarjeta, 3.50 €'],
  [-3.5, undefined, 'Ajuste sin cuenta, menos 3.50 €'],
])('an adjustment of %d: %#', (amount, account, name) => {
  expect(nameAdjustment({ amount }, account)).toBe(name);
});
