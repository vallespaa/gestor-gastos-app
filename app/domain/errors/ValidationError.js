// Datos que el usuario puede corregir. El mensaje se muestra tal cual en los
// formularios; cualquier otro error lleva un aviso genérico.
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}
