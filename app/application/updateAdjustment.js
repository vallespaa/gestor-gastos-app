import Adjustment from '../domain/entities/Adjustment.js';

export const updateAdjustment = async (repository, data) => {
  const updatedAdjustment = Adjustment.fromPlainObject(data);

  if (!updatedAdjustment.isValid()) {
    throw new Error('Ajuste inválido');
  }

  await repository.update(updatedAdjustment);
};
