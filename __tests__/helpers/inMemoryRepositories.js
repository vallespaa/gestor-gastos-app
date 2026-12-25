import AccountRepository from '../../app/domain/repositories/AccountRepository';
import AdjustmentRepository from '../../app/domain/repositories/AdjustmentRepository';
import CategoryRepository from '../../app/domain/repositories/CategoryRepository';
import TransactionRepository from '../../app/domain/repositories/TransactionRepository';
import TransferRepository from '../../app/domain/repositories/TransferRepository';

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

// `movements` holds the repositories whose lists are replaced with the account.
export class InMemoryAccountRepository extends inMemory(AccountRepository) {
  constructor(items, movements = {}) {
    super(items);
    this.movements = movements;
  }

  async deleteAndReplaceMovements(id, lists) {
    await super.delete(id);
    await this.replaceMovements(lists);
  }

  async replaceMovements(lists) {
    Object.entries(this.movements).forEach(([key, repository]) => {
      repository.items = lists[key];
    });
  }
}
export const InMemoryCategoryRepository = inMemory(CategoryRepository);
export const InMemoryTransactionRepository = inMemory(TransactionRepository);
export const InMemoryTransferRepository = inMemory(TransferRepository);

export class InMemoryAdjustmentRepository extends inMemory(
  AdjustmentRepository,
) {
  async getByAccount(accountId) {
    return this.items.filter((item) => item.accountId === accountId);
  }
}
