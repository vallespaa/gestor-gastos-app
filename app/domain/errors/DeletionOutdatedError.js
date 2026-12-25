// Lo guardado ha cambiado desde que se preguntó qué borrar. No se ha escrito
// nada, y hay que volver a preguntar con los datos nuevos.
export class DeletionOutdatedError extends Error {
  constructor() {
    super('Los datos han cambiado desde que se preguntó.');
    this.name = 'DeletionOutdatedError';
  }
}
