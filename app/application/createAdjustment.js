import Adjustment from '../domain/entities/Adjustment.js';

export const createAdjustment = async (repository, data) => {
  const adjustment = Adjustment.fromPlainObject(data);

  if (!adjustment.isValid()) {
    throw new Error('Ajuste inválido');
  }

  return await repository.create(adjustment);
};
