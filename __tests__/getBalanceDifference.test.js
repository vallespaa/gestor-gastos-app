import { getBalanceDifference } from '../ui/features/accounts/utils/getBalanceDifference';

describe('getBalanceDifference', () => {
  it.each([
    [150, 100, 50],
    [99.5, 100, -0.5],
    [-20, 30, -50],
    [-20, -50, 30],
    [5, 0, 5],
    [0.7, 0.1 + 0.2, 0.4],
    [1, 100, -99],
    [0, 100, -100],
  ])('from a typed %d with a balance of %d is %d', (typed, current, diff) => {
    expect(getBalanceDifference(typed, current)).toBe(diff);
  });

  it.each([
    ['the same balance typed again', 0.3, 0.1 + 0.2],
    ['less than half a cent', 10, 10.004],
    ['a balance of 0', 0, 0],
    ['a tiny balance shown as 0', 0, 0.1 + 0.2 - 0.3],
  ])('is 0 with %s', (_, typed, current) => {
    expect(getBalanceDifference(typed, current)).toBe(0);
  });
});
