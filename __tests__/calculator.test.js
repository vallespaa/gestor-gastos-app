import {
  evaluateExpression,
  formatAmount,
  parseAmount,
} from '../shared/utils/calculator';

describe('evaluateExpression', () => {
  it('returns 0 for an empty expression', () => {
    expect(evaluateExpression('')).toBe(0);
  });

  it('parses a comma as the decimal separator', () => {
    expect(evaluateExpression('12,5')).toBe(12.5);
    expect(evaluateExpression(',5')).toBe(0.5);
    expect(evaluateExpression('3,')).toBe(3);
  });

  it('respects operator precedence', () => {
    expect(evaluateExpression('2+3*4')).toBe(14);
    expect(evaluateExpression('10-6/2')).toBe(7);
    expect(evaluateExpression('8/2*3')).toBe(12);
  });

  it('ignores trailing operators', () => {
    expect(evaluateExpression('12+')).toBe(12);
    expect(evaluateExpression('12,5*')).toBe(12.5);
  });

  it('allows negative results', () => {
    expect(evaluateExpression('5-10')).toBe(-5);
  });

  it('rounds the result to cents', () => {
    expect(evaluateExpression('0,1+0,2')).toBe(0.3);
    expect(evaluateExpression('1/3')).toBe(0.33);
    expect(evaluateExpression('2/3')).toBe(0.67);
  });

  it('returns null on division by zero', () => {
    expect(evaluateExpression('5/0')).toBeNull();
  });

  it('returns null for malformed input', () => {
    expect(evaluateExpression('1,2,3')).toBeNull();
    expect(evaluateExpression('+5')).toBeNull();
    expect(evaluateExpression('5++5')).toBeNull();
    expect(evaluateExpression('abc')).toBeNull();
  });
});

describe('formatAmount', () => {
  it('uses a comma for decimals and drops trailing zeros', () => {
    expect(formatAmount(0)).toBe('0');
    expect(formatAmount(12.5)).toBe('12,5');
    expect(formatAmount(0.33)).toBe('0,33');
    expect(formatAmount(-5)).toBe('-5');
  });

  it('groups thousands with dots', () => {
    expect(formatAmount(1234.5)).toBe('1.234,5');
    expect(formatAmount(1234567)).toBe('1.234.567');
    expect(formatAmount(-1234)).toBe('-1.234');
  });
});

describe('parseAmount', () => {
  const AMBIGUOUS = (text, ...options) =>
    `«${text}» se puede leer de dos formas. Escribe ${options.join(' o ')}.`;
  const DECIMALS = 'Escribe el importe con dos decimales como mucho.';
  const TOO_BIG = 'El importe es demasiado grande.';

  it.each([
    ['1234', 1234],
    ['1234,5', 1234.5],
    ['1234.56', 1234.56],
    [',5', 0.5],
    ['5,', 5],
    ['0', 0],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1 234,56', 1234.56],
    ['1\u00a0234,56', 1234.56],
    ['1\u202f234,56', 1234.56],
    ['1 234', 1234],
    ['1.234.567', 1234567],
    ['1,234,567', 1234567],
    ['1.234.567,89', 1234567.89],
    ['01.234,56', 1234.56],
    ['1.234,56 €', 1234.56],
    ['1.234,56\u00a0€', 1234.56],
    ['€ 1.234,56', 1234.56],
    ['  1.234,56  ', 1234.56],
    ['999.999.999.999,99', 999999999999.99],
    ['1.000.000.000.000', 1e12],
  ])('reads "%s" as %d', (text, value) => {
    expect(parseAmount(text)).toEqual({ value });
  });

  it.each([
    ['1.234', AMBIGUOUS('1.234', '1234', '1,23')],
    ['1,234', AMBIGUOUS('1,234', '1234', '1,23')],
    ['12.300 €', AMBIGUOUS('12.300', '12300', '12,30')],
    ['01.234', AMBIGUOUS('01.234', '1234', '1,23')],
    ['1,005', AMBIGUOUS('1,005', '1005', '1,00')],
    ['0,333', DECIMALS],
    ['1,0055', DECIMALS],
    ['1234,567', DECIMALS],
    ['1.234,567', DECIMALS],
    ['1,234.567', DECIMALS],
    ['1.000.000.000.000,01', TOO_BIG],
    ['99999999999999999,99', TOO_BIG],
  ])('refuses "%s" and explains why', (text, warning) => {
    expect(parseAmount(text)).toEqual({ value: null, warning });
  });

  it.each([
    '12.34,5',
    '1.23.45',
    '1,2,3',
    '1.234.56',
    '1234.567,89',
    '0.123.456',
    '12 34',
    '12\t345',
    '12\n345',
    'abc',
    '12abc34',
    '1e5',
    '12-5',
    '50/2',
    '1234,56-',
    '€ 5 €',
    '5 EUR',
    '€',
    '.',
    '',
    '  ',
    '-5',
    '−5',
    '+5',
  ])('refuses "%s"', (text) => {
    expect(parseAmount(text)).toEqual({ value: null });
  });

  describe('with a sign', () => {
    const parse = (text) => parseAmount(text, { signed: true });

    it.each([
      ['-1.234,56', -1234.56],
      ['−1.234,56', -1234.56],
      ['-1.234,56 €', -1234.56],
      ['+5', 5],
      ['5', 5],
      ['-0', 0],
      ['-1.000.000.000.000', -1e12],
    ])('reads "%s" as %d', (text, value) => {
      expect(parse(text)).toEqual({ value });
    });

    it.each(['-', '+', '.', '-.', '--5', '5-', '12-5'])(
      'refuses "%s"',
      (text) => {
        expect(parse(text)).toEqual({ value: null });
      },
    );

    it('refuses a negative amount over the maximum', () => {
      expect(parse('-1.000.000.000.000,01')).toEqual({
        value: null,
        warning: TOO_BIG,
      });
    });

    it('keeps the sign in the explanation', () => {
      expect(parse('−1.234').warning).toBe(
        AMBIGUOUS('−1.234', '-1234', '-1,23'),
      );
    });
  });
});
