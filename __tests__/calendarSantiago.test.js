/**
 * @jest-environment ./__tests__/helpers/timeZoneEnvironment.js
 * @time-zone America/Santiago
 */
import { pickDay } from '../shared/utils/calendar';
import { describeCalendar } from './helpers/calendarCases';

// West of UTC, and its clocks change at midnight.
describeCalendar('America/Santiago', 180, 240);

const noon = (year, month, day) => new Date(year, month - 1, day, 12);

// 7 September 2025 starts at 01:00.
it.each([
  ['00:00', '2025-08-20T00:00:00.000-04:00', '2025-09-07T01:00:00.000-03:00'],
  ['00:30', '2025-08-20T00:30:07.089-04:00', '2025-09-07T01:30:07.089-03:00'],
])('moves %s one hour later, on the same day', (_time, from, to) => {
  expect(pickDay(new Date(from), noon(2025, 9, 7))).toEqual(new Date(to));
});

// 23:30 happens twice on 5 April 2025.
it('keeps the second of two equal hours if it is the day it had', () => {
  const second = new Date('2025-04-05T23:30:07.089-04:00');
  expect(pickDay(second, noon(2025, 4, 5)).getTime()).toBe(second.getTime());
});
