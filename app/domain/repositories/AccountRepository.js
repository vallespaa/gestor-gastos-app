export default class AccountRepository {
  async getAll() {
    throw new Error('getAll() not implemented');
  }

  async create(account) {
    throw new Error('create() not implemented');
  }

  // Borra la cuenta y sustituye las tres listas de movimientos enteras, o no
  // cambia nada si falla.
  async deleteAndReplaceMovements(
    id,
    { transactions, transfers, adjustments },
  ) {
    throw new Error('deleteAndReplaceMovements() not implemented');
  }

  // Sustituye las tres listas enteras sin tocar las cuentas, o no cambia nada si
  // falla.
  async replaceMovements({ transactions, transfers, adjustments }) {
    throw new Error('replaceMovements() not implemented');
  }

  async update(updatedAccount) {
    throw new Error('update() not implemented');
  }
}
