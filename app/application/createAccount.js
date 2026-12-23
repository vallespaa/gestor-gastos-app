import Account from '../domain/entities/Account.js';
import { validateAccount } from '../domain/validation/validateAccount';

export const createAccount = async (repository, data) => {
  const account = Account.fromPlainObject(data);
  validateAccount(account, await repository.getAll());
  return await repository.create(account);
};
