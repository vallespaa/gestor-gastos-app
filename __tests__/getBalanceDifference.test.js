import { getBalanceDifference } from '../ui/features/accounts/utils/getBalanceDifference';

describe('getBalanceDifference', () => {
  it.each([
    ['150', 100, 50],
    ['99.5', 100, -0.5],
    ['-20', 30, -50],
    ['-20', -50, 30],
    ['+5', 0, 5],
    ['.5', 0, 0.5],
    ['0.7', 0.1 + 0.2, 0.4],
    ['1', 100, -99],
  ])('from the text "%s" with a balance of %d is %d', (text, current, diff) => {
    expect(getBalanceDifference(text, current)).toBe(diff);
  });

  it.each([
    ['the untouched balance', 0.1 + 0.2, 0.1 + 0.2],
    ['the same balance typed again', '0.3', 0.1 + 0.2],
    ['less than half a cent', '10', 10.004],
    ['a balance of 0', '0', 0],
  ])('is 0 with %s', (_, value, current) => {
    expect(getBalanceDifference(value, current)).toBe(0);
  });

  it('counts an empty field as 0', () => {
    expect(getBalanceDifference('', 100)).toBe(-100);
    expect(getBalanceDifference('', 0)).toBe(0);
  });

  it.each(['-', '+', '.', '-.', '12,5'])(
    'is null when "%s" is not a number',
    (text) => {
      expect(getBalanceDifference(text, 100)).toBeNull();
    },
  );
});
