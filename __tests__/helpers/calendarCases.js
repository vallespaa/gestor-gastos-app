import {
  getMonthWeeks,
  pickDay,
  startOfShownMonth,
} from '../../shared/utils/calendar';

const at = (year, month, day, ...time) =>
  new Date(year, month - 1, day, ...time);
const dayOf = (date) => [
  date.getFullYear(),
  date.getMonth() + 1,
  date.getDate(),
];
const timeOf = (date) => [
  date.getHours(),
  date.getMinutes(),
  date.getSeconds(),
  date.getMilliseconds(),
];

// The same rules in any time zone. The offsets of January and July prove that
// the file runs in its own, and not in the one of the other tests.
export const describeCalendar = (timeZone, january, july) => {
  it(`runs in ${timeZone}`, () => {
    // Both through Intl, which may give a zone its old name.
    const nameOf = (options) =>
      Intl.DateTimeFormat('es', options).resolvedOptions().timeZone;
    expect(nameOf()).toBe(nameOf({ timeZone }));
    expect(at(2025, 1, 1).getTimezoneOffset()).toBe(january);
    expect(at(2025, 7, 1).getTimezoneOffset()).toBe(july);
  });

  describe('the weeks of a month', () => {
    it.each([
      ['4 weeks', 2021, 2, 4, 0, 28],
      ['5 weeks', 2026, 12, 5, 1, 31],
      ['6 weeks', 2026, 3, 6, 6, 31],
      ['a leap February', 2024, 2, 5, 3, 29],
      ['a February of 28 days', 2025, 2, 5, 5, 28],
      ['a century that is not leap', 2100, 2, 4, 0, 28],
      ['a change to summer time', 2025, 3, 6, 5, 31],
      ['a change to winter time', 2025, 10, 5, 2, 31],
      ['the change of Santiago in September', 2025, 9, 5, 0, 30],
    ])('%s: %d-%d', (_name, year, month, weekCount, before, days) => {
      // From the last moment of the month, the closest to the next one
      const weeks = getMonthWeeks(at(year, month, days, 23, 59, 59, 999));
      expect(weeks).toHaveLength(weekCount);
      weeks.forEach((week) => expect(week).toHaveLength(7));

      const cells = weeks.flat();
      expect(cells.slice(0, before).every((cell) => cell === null)).toBe(true);
      expect(cells.slice(before + days).every((cell) => cell === null)).toBe(
        true,
      );
      expect(cells.slice(before, before + days).map(dayOf)).toEqual(
        Array.from({ length: days }, (_, i) => [year, month, i + 1]),
      );
      weeks.forEach((week) =>
        week.forEach((day, i) => {
          if (day) expect(day.getDay()).toBe((i + 1) % 7); // Monday first
        }),
      );
    });

    it('goes from any day to the first of its month', () => {
      expect(dayOf(startOfShownMonth(at(2025, 1, 31, 23, 59)))).toEqual([
        2025, 1, 1,
      ]);
      expect(dayOf(startOfShownMonth(at(2024, 2, 29)))).toEqual([2024, 2, 1]);
    });
  });

  describe('picking a day', () => {
    it.each([
      ['another day', [2025, 6, 10], [2025, 6, 24]],
      ['31 to a shorter month', [2025, 1, 31], [2025, 2, 15]],
      ['31 to a month of 30 days', [2025, 5, 31], [2025, 6, 30]],
      ['29 February to a normal year', [2024, 2, 29], [2025, 2, 28]],
      ['to 29 February', [2025, 3, 31], [2024, 2, 29]],
      ['the next year', [2025, 12, 31], [2026, 1, 1]],
      ['the previous year', [2026, 1, 1], [2025, 12, 31]],
      ['the future', [2025, 6, 10], [2031, 8, 31]],
    ])('%s keeps the time', (_name, from, to) => {
      for (const time of [
        [0, 0, 0, 0],
        [0, 30, 7, 89],
        [12, 0, 0, 0],
        [23, 59, 59, 999],
      ]) {
        const picked = pickDay(at(...from, ...time), at(...to, 12));
        expect(dayOf(picked)).toEqual(to);
        expect(timeOf(picked)).toEqual(time);
      }
    });

    // Every day of the month and those around it: none moves to another day.
    it.each([
      [2025, 3],
      [2025, 4],
      [2025, 9],
      [2025, 10],
      [2024, 2],
    ])('is that day at any time, in %d-%d', (year, month) => {
      const days = getMonthWeeks(at(year, month, 1))
        .flat()
        .filter(Boolean);
      for (const time of [
        [0, 0],
        [0, 30],
        [2, 30],
        [23, 59, 59, 999],
      ]) {
        for (const day of days) {
          const picked = pickDay(at(2025, 1, 31, ...time), day);
          expect(dayOf(picked)).toEqual(dayOf(day));
        }
      }
    });

    it('does not change the date it gets', () => {
      const date = at(2025, 6, 10, 9, 8, 7, 6);
      const before = date.getTime();
      pickDay(date, at(2024, 2, 29, 12));
      expect(date.getTime()).toBe(before);
    });

    it('is the same moment if it is the day it had', () => {
      const date = at(2025, 6, 10, 9, 8, 7, 6);
      expect(pickDay(date, at(2025, 6, 10, 12)).getTime()).toBe(date.getTime());
    });
  });
};
