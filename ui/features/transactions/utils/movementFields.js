import { roundAsShown } from '../../../../shared/utils/calculator';

// Un importe guardado, como texto para editarlo: el mismo valor que se ve en la
// lista. 12.5 -> "12,5"
export const toAmountText = (amount) =>
  String(roundAsShown(amount)).replace('.', ',');

// La fecha que se guarda. Sin cambios es la que había, tal cual. Si cambia,
// conserva su formato: los ajustes de una cuenta guardan un número, y los que
// sustituyen a una transferencia, un texto.
export const toStoredDate = (date, stored) => {
  if (date.getTime() === new Date(stored).getTime()) return stored;
  return typeof stored === 'number' ? date.getTime() : date.toISOString();
};
