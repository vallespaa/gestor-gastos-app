import { DeletionBlockedError } from '../domain/errors/DeletionBlockedError';
import { DeletionOutdatedError } from '../domain/errors/DeletionOutdatedError';
import {
  moveOrphans,
  removeOrphans,
} from '../domain/movements/orphanMovements';
import { MOVEMENTS } from './deleteAccount';
import { readForOrphans } from './readAccountsAndMovements';

// Mueve a una cuenta, o borra, todos los movimientos sin cuenta. `version` es la
// de `getOrphanMovements`.
export const resolveOrphanMovements = async (
  repositories,
  { movements, toAccountId, version } = {},
) => {
  const { stored, version: currentVersion } =
    await readForOrphans(repositories);

  if (version !== undefined && version !== currentVersion) {
    throw new DeletionOutdatedError();
  }

  if (movements === MOVEMENTS.MOVE) {
    if (!stored.accounts.some((account) => account.id === toAccountId)) {
      throw new DeletionBlockedError(
        'La cuenta elegida para los movimientos no existe, así que no se han movido.',
      );
    }
    await repositories.accounts.replaceMovements(
      moveOrphans(toAccountId, stored),
    );
    return;
  }

  if (movements !== MOVEMENTS.DELETE) {
    throw new DeletionBlockedError(
      'Elige si mover los movimientos a una cuenta o borrarlos.',
    );
  }
  await repositories.accounts.replaceMovements(removeOrphans(stored));
};
