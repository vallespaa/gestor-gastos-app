import { sayAmount } from '../../../utils/sayAmount';

// Lo que lee el lector de pantalla en cada fila de la lista: una sola frase, con
// el tipo de movimiento y sin símbolos.

const euros = (amount) => sayAmount(`${amount.toFixed(2)} €`);

export const nameTransaction = ({ type, amount }, category, account) =>
  [
    category?.name ?? 'Sin categoría',
    type === 'GASTOS' ? 'gasto' : 'ingreso',
    euros(amount),
    ...(account ? [] : ['sin cuenta']),
  ].join(', ');

export const nameTransfer = ({ amount }, fromAccount, toAccount) => {
  const from = fromAccount ? ` de ${fromAccount.name}` : '';
  const to = toAccount ? ` a ${toAccount.name}` : '';
  const missing =
    !fromAccount && !toAccount
      ? ' sin cuentas'
      : (!fromAccount && ', sin cuenta de origen') ||
        (!toAccount && ', sin cuenta de destino') ||
        '';
  return `Transferencia${from}${to}${missing}, ${euros(amount)}`;
};

export const nameAdjustment = ({ amount }, account) =>
  `Ajuste ${account ? `de ${account.name}` : 'sin cuenta'}, ${euros(amount)}`;
