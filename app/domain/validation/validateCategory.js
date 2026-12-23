import { ValidationError } from '../errors/ValidationError';
import { hasName, isNameTaken } from './names';

// `current` es la categoría guardada que se está editando, si la hay. Si ni su
// nombre ni su tipo cambian no se comprueba: así se puede editar una repetida.
export const validateCategory = (category, categories, current) => {
  if (!hasName(category)) {
    throw new ValidationError('Por favor ingresa un nombre para la categoría');
  }

  if (!category.isValid()) {
    throw new ValidationError('El tipo de la categoría no es válido');
  }

  const isSameType = (other) => other.type === category.type;

  if (current && isSameType(current) && isNameTaken(category, [current])) {
    return;
  }

  // El nombre solo es único dentro de su tipo: «Otros» existe en los dos.
  if (isNameTaken(category, categories.filter(isSameType))) {
    const type = category.isExpenseCategory() ? 'gastos' : 'ingresos';
    throw new ValidationError(
      `Ya existe una categoría de ${type} con ese nombre`,
    );
  }
};
