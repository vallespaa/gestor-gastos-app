/**
 * @jest-environment ./__tests__/helpers/timeZoneEnvironment.js
 * @time-zone Europe/Madrid
 */
import { pickDay } from '../shared/utils/calendar';
import { describeCalendar } from './helpers/calendarCases';

describeCalendar('Europe/Madrid', -60, -120);

const noon = (year, month, day) => new Date(year, month - 1, day, 12);

it('moves an hour that does not exist one hour later, on the same day', () => {
  const date = new Date('2025-01-15T02:30:07.089+01:00');
  expect(pickDay(date, noon(2025, 3, 30))).toEqual(
    new Date('2025-03-30T03:30:07.089+02:00'),
  );
});

// 31 March 2024 has no 02:30, and it is between the two dates if the year
// changes first.
it('does not lose the hour on the way to another year', () => {
  const date = new Date('2025-03-31T02:30:00.000+02:00');
  expect(pickDay(date, noon(2024, 6, 5))).toEqual(
    new Date('2024-06-05T02:30:00.000+02:00'),
  );
});

// 02:30 happens twice on 26 October 2025.
it('keeps the second of two equal hours if it is the day it had', () => {
  const second = new Date('2025-10-26T02:30:07.089+01:00');
  expect(pickDay(second, noon(2025, 10, 26)).getTime()).toBe(second.getTime());
});

it('is the chosen day when its hour happens twice', () => {
  const date = new Date('2025-10-20T02:30:00.000+02:00');
  expect(pickDay(date, noon(2025, 10, 26))).toEqual(
    new Date('2025-10-26T02:30:00.000+02:00'),
  );
});
