import { parseAmount } from '../../../../shared/utils/calculator';

// Como cualquier importe, pero admite un signo y vacío cuenta como 0.
export const parseBalance = (text) =>
  text.trim() ? parseAmount(text, { signed: true }) : { value: 0 };
