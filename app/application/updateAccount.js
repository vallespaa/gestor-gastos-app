import Account from '../domain/entities/Account.js';
import { validateAccount } from '../domain/validation/validateAccount';

export const updateAccount = async (repository, data) => {
  const updatedAccount = Account.fromPlainObject(data);
  const accounts = await repository.getAll();
  const current = accounts.find(({ id }) => id === updatedAccount.id);

  // Con un id desconocido no se escribe nada, así que no hay nada que validar.
  if (!current) return;

  validateAccount(updatedAccount, accounts, current);
  await repository.update(updatedAccount);
};
