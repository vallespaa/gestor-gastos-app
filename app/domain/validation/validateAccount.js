import { ValidationError } from '../errors/ValidationError';
import { isNameTaken } from './names';

// `current` es la cuenta guardada que se está editando, si la hay. Si su
// nombre no cambia no se comprueba: así se puede editar uno ya repetido.
export const validateAccount = (account, accounts, current) => {
  if (!account.isValid()) {
    throw new ValidationError('Por favor ingresa un nombre para la cuenta');
  }

  if (current && isNameTaken(account, [current])) return;

  if (isNameTaken(account, accounts)) {
    throw new ValidationError('Ya existe una cuenta con ese nombre');
  }
};
