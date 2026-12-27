// Un importe para el lector de pantalla, tal como se ve pero con el signo en
// palabras: puede saltarse el «-». «-3.50 €» -> «menos 3.50 €»
export const sayAmount = (shown) => shown.replace(/^-/, 'menos ');
