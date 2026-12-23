export default class AccountRepository {
  async getAll() {
    throw new Error('getAll() not implemented');
  }

  async create(account) {
    throw new Error('create() not implemented');
  }

  // Borra la cuenta y todos sus ajustes, o nada si falla.
  async deleteWithAdjustments(id) {
    throw new Error('deleteWithAdjustments() not implemented');
  }

  async update(updatedAccount) {
    throw new Error('update() not implemented');
  }
}
