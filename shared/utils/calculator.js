const OPERATORS = ['+', '-', '*', '/'];
const NUMBER_PATTERN = /^(\d+,?\d*|,\d+)$/;

export const isOperator = (char) => OPERATORS.includes(char);

const toNumber = (str) =>
  NUMBER_PATTERN.test(str) ? Number(str.replace(',', '.')) : null;

export const roundToCents = (value) =>
  Math.round((value + Number.EPSILON) * 100) / 100;

// Evalúa una expresión del teclado (p. ej. "12,5+3*2") respetando la
// precedencia de * y /, redondeando a céntimos. Devuelve null si es
// inválida o divide entre cero.
export const evaluateExpression = (exp) => {
  let clean = exp;
  while (isOperator(clean.slice(-1))) {
    clean = clean.slice(0, -1);
  }
  if (!clean) return 0;

  // "12+3*2" -> ['12', '+', '3', '*', '2']
  const parts = clean.split(/([+\-*/])/);
  const first = toNumber(parts[0]);
  if (first === null) return null;

  const terms = [first];
  for (let i = 1; i < parts.length; i += 2) {
    const operator = parts[i];
    const value = toNumber(parts[i + 1]);
    if (value === null) return null;

    const last = terms.length - 1;
    if (operator === '*') terms[last] *= value;
    else if (operator === '/') {
      if (value === 0) return null;
      terms[last] /= value;
    } else terms.push(operator === '-' ? -value : value);
  }

  return roundToCents(terms.reduce((sum, term) => sum + term, 0));
};

// Con importes mayores, restar y sumar saldos puede dar un céntimo de más: con
// 1e13 ya pasa al cambiar un saldo grande por otro de signo contrario.
const MAX_AMOUNT = 1e12;

// Parte entera, seguida o con los miles de tres en tres, y parte decimal. Los
// miles admiten espacios, también los de no separación, pero no un tabulador:
// al copiar dos celdas serían dos números.
const AMOUNT_PATTERN =
  /^(\d+|0*[1-9]\d{0,2}([., \u00a0\u202f])\d{3}(?:\2\d{3})*)?(?:([.,])(\d*))?$/;

const refuse = (warning) => ({ value: null, warning });

// Lee el importe que se escribe o se pega en un campo ("1.234,56 €"). Devuelve
// { value }, o { value: null, warning } si no hay una sola forma de leerlo;
// `warning` solo está cuando se puede decir qué corregir. La regla y su porqué:
// docs/behavior/importes.md
export const parseAmount = (text, { signed = false } = {}) => {
  const typed = text.trim().replace(/^€\s*|\s*€$/, '');
  const hasSign = signed && /^[+\-−]/.test(typed);
  const sign = hasSign && typed[0] !== '+' ? '-' : '';

  const match = (hasSign ? typed.slice(1) : typed).match(AMOUNT_PATTERN);
  if (!match) return refuse();

  const [, integer = '', thousands, separator, decimals = ''] = match;
  if (!integer && !decimals) return refuse();
  if (thousands && thousands === separator) return refuse();

  const digits = integer.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0';

  if (decimals.length > 2) {
    const canBeThousands =
      !thousands &&
      decimals.length === 3 &&
      digits !== '0' &&
      digits.length <= 3;

    return refuse(
      canBeThousands
        ? `«${typed}» se puede leer de dos formas. Escribe ${sign}${digits}${decimals} o ${sign}${digits},${decimals.slice(0, 2)}.`
        : 'Escribe el importe con dos decimales como mucho.',
    );
  }

  const value = Number(`${sign}${digits}.${decimals || 0}`);
  if (Math.abs(value) > MAX_AMOUNT) {
    return refuse('El importe es demasiado grande.');
  }

  return { value: value || 0 }; // sin -0
};

// Un importe guardado puede tener decimales de más. Lo redondea como lo muestran
// las listas, que usan toFixed: con 1.005, roundToCents daría otra cosa.
export const roundAsShown = (value) => Number(value.toFixed(2)) || 0;

// 1234.5 -> "1.234,5"
export const formatAmount = (value) => {
  const [integer, decimals] = Math.abs(value).toString().split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = value < 0 ? '-' : '';
  return decimals ? `${sign}${grouped},${decimals}` : `${sign}${grouped}`;
};
