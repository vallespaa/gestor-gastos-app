import AccountRepository from '../../app/domain/repositories/AccountRepository';
import AdjustmentRepository from '../../app/domain/repositories/AdjustmentRepository';
import CategoryRepository from '../../app/domain/repositories/CategoryRepository';
import TransactionRepository from '../../app/domain/repositories/TransactionRepository';

// Same contract as the AsyncStorage repositories, minus the default seed data:
// updating or deleting an unknown id is a no-op.
const inMemory = (Base) =>
  class extends Base {
    constructor(items = []) {
      super();
      this.items = [...items];
    }

    async getAll() {
      return [...this.items];
    }

    async create(item) {
      this.items = [...this.items, item];
    }

    async update(updatedItem) {
      this.items = this.items.map((item) =>
        item.id === updatedItem.id ? updatedItem : item,
      );
    }

    async delete(id) {
      this.items = this.items.filter((item) => item.id !== id);
    }
  };

export const InMemoryAccountRepository = inMemory(AccountRepository);
export const InMemoryCategoryRepository = inMemory(CategoryRepository);
export const InMemoryTransactionRepository = inMemory(TransactionRepository);

export class InMemoryAdjustmentRepository extends inMemory(
  AdjustmentRepository,
) {
  async getByAccount(accountId) {
    return this.items.filter((item) => item.accountId === accountId);
  }
}
