/**
 * @jest-environment ./__tests__/helpers/timeZoneEnvironment.js
 * @time-zone America/Nuuk
 */
import { pickDay } from '../shared/utils/calendar';
import { describeCalendar } from './helpers/calendarCases';

// Its clocks go forward at 23:00, so one hour later is already the next day.
describeCalendar('America/Nuuk', 120, 60);

// 29 March 2025 ends at 22:59:59.999.
it.each([
  ['23:00', '2025-03-10T23:00:00.000-02:00', '2025-03-29T22:00:00.000-02:00'],
  ['23:30', '2025-03-10T23:30:07.089-02:00', '2025-03-29T22:30:07.089-02:00'],
  [
    '23:59:59.999',
    '2025-03-10T23:59:59.999-02:00',
    '2025-03-29T22:59:59.999-02:00',
  ],
])('moves %s one hour earlier, on the same day', (_time, from, to) => {
  expect(pickDay(new Date(from), new Date(2025, 2, 29, 12))).toEqual(
    new Date(to),
  );
});
