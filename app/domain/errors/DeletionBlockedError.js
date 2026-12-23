// El borrado no se ha hecho porque hay movimientos o porque no se ha podido
// comprobar. El mensaje se muestra tal cual en los formularios.
export class DeletionBlockedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DeletionBlockedError';
  }
}
