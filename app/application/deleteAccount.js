import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../domain/errors/DeletionOutdatedError';
import {
  countMovements,
  moveMovements,
  removeMovements,
} from '../domain/movements/reassignMovements';
import { readForAccountDeletion } from './readAccountsAndMovements';

export const MOVEMENTS = {
  MOVE: 'move',
  DELETE: 'delete',
};

// `movements` dice qué hacer con los movimientos de la cuenta: sin decirlo, una
// cuenta que los tiene no se borra. `version` es la de `getAccountDeletion`.
export const deleteAccount = async (
  repositories,
  id,
  { movements, toAccountId, version } = {},
) => {
  const { stored, version: currentVersion } =
    await readForAccountDeletion(repositories);

  if (version !== undefined && version !== currentVersion) {
    throw new DeletionOutdatedError();
  }

  const { accounts } = stored;
  if (!accounts.some((account) => account.id === id)) return;

  if (movements === MOVEMENTS.MOVE) {
    const canReceive =
      toAccountId !== id &&
      accounts.some((account) => account.id === toAccountId);
    if (!canReceive) {
      throw new DeletionBlockedError(
        'La cuenta elegida para los movimientos no existe, así que no se ha borrado.',
      );
    }
    await repositories.accounts.deleteAndReplaceMovements(
      id,
      moveMovements(id, toAccountId, stored),
    );
    return;
  }

  if (movements !== MOVEMENTS.DELETE && countMovements(id, stored) > 0) {
    throw new DeletionBlockedError(
      'Esta cuenta tiene movimientos. Elige si moverlos a otra cuenta o borrarlos.',
    );
  }
  await repositories.accounts.deleteAndReplaceMovements(
    id,
    removeMovements(id, stored),
  );
};
