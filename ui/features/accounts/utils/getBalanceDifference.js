import { roundToCents } from '../../../../shared/utils/calculator';

// Diferencia en céntimos exactos entre el balance del formulario y el actual.
// Un campo vacío cuenta como 0. Devuelve null si no es un número ("-", ".").
export const getBalanceDifference = (value, currentBalance) => {
  const balance = Number(value);
  if (!Number.isFinite(balance)) return null;

  // `|| 0` evita el -0
  return roundToCents(balance - currentBalance) || 0;
};
