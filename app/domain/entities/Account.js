import { hasName } from '../validation/names';

export default class Account {
  constructor({ id, name }) {
    this.id = id;
    this.name = name;
  }

  isValid() {
    return hasName(this);
  }

  static fromPlainObject(obj) {
    return new Account(obj);
  }

  toPlainObject() {
    return {
      id: this.id,
      name: this.name,
    };
  }
}
