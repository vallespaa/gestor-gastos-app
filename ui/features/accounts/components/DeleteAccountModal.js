import MovementsPanel, { change, euros } from './MovementsPanel';

const getTexts = ({ movementCount, balance, total, totalAfterDeleting }) => {
  const movements =
    movementCount === 1 ? '1 movimiento' : `${movementCount} movimientos`;

  return {
    outdated:
      'Los datos han cambiado y no se ha borrado nada. Revisa los nuevos.',
    summary: `La cuenta tiene ${movements} y un saldo de ${euros(balance)}.`,
    move: 'Mover a otra cuenta',
    moving: [
      'Elige la cuenta de destino. Las transferencias entre las dos cuentas se quitan, porque el dinero queda en la misma.',
    ],
    confirmMove: 'Mover y eliminar la cuenta',
    deleting: [
      'Se borran la cuenta y sus movimientos. Los gastos e ingresos también desaparecen de los resúmenes. No se puede deshacer.',
      'Las demás cuentas conservan su saldo: cada transferencia con ellas se sustituye por un ajuste.',
      change('El total', total, totalAfterDeleting),
    ],
    confirmDelete: 'Borrar todo y eliminar la cuenta',
  };
};

export default function DeleteAccountModal({ accountName, ...panel }) {
  return (
    <MovementsPanel
      title={`Eliminar «${accountName}»`}
      getTexts={getTexts}
      {...panel}
    />
  );
}
