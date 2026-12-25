import { roundToCents } from '../../../../shared/utils/calculator';

// Diferencia en céntimos exactos entre el balance del formulario y el actual.
export const getBalanceDifference = (balance, currentBalance) =>
  roundToCents(balance - currentBalance) || 0; // `|| 0` evita el -0
