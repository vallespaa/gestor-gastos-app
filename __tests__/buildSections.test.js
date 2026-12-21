import {
  buildSections,
  TYPE_FILTERS,
} from '../ui/features/transactions/utils/buildSections';

// Local noon on fixed days, so the tests don't depend on the time zone.
const TODAY = new Date(2025, 5, 15, 12);
const YESTERDAY = new Date(2025, 5, 14, 12);
const OLDER = new Date(2025, 5, 10, 12);

const data = {
  transactions: [
    { id: 'g-old', type: 'GASTOS', amount: 5, date: OLDER.toISOString() },
    { id: 'g-today', type: 'GASTOS', amount: 10, date: TODAY.toISOString() },
    {
      id: 'i-yesterday',
      type: 'INGRESOS',
      amount: 100,
      date: YESTERDAY.toISOString(),
    },
  ],
  transfers: [
    {
      id: 'tr-today',
      amount: 20,
      date: new Date(2025, 5, 15, 9).toISOString(),
    },
  ],
  // Adjustments are stored with a numeric timestamp, not an ISO string.
  adjustments: [{ id: 'a-yesterday', amount: -3, date: +YESTERDAY - 1000 }],
};

const summary = (sections) =>
  sections.map(({ title, data: items }) => [title, items.map((i) => i.id)]);

describe('buildSections', () => {
  beforeEach(() => jest.useFakeTimers({ now: TODAY }));
  afterEach(() => jest.useRealTimers());

  it('merges every kind, newest first and grouped by day', () => {
    expect(summary(buildSections(data, TYPE_FILTERS.ALL))).toEqual([
      ['Hoy', ['g-today', 'tr-today']],
      ['Ayer', ['i-yesterday', 'a-yesterday']],
      ['Martes, 10 de junio', ['g-old']],
    ]);
  });

  it('shows everything when no filter is given', () => {
    expect(buildSections(data)).toEqual(buildSections(data, TYPE_FILTERS.ALL));
  });

  it('tags each item with its source', () => {
    const items = buildSections(data).flatMap((s) => s.data);
    const sources = Object.fromEntries(items.map((i) => [i.id, i.source]));
    expect(sources).toEqual({
      'g-today': 'transaction',
      'g-old': 'transaction',
      'i-yesterday': 'transaction',
      'tr-today': 'transfer',
      'a-yesterday': 'adjustment',
    });
  });

  it.each([
    [
      'EXPENSES',
      [
        ['Hoy', ['g-today']],
        ['Martes, 10 de junio', ['g-old']],
      ],
    ],
    ['INCOME', [['Ayer', ['i-yesterday']]]],
    ['TRANSFERS', [['Hoy', ['tr-today']]]],
    ['ADJUSTMENTS', [['Ayer', ['a-yesterday']]]],
  ])('%s keeps only its kind and drops empty days', (filter, expected) => {
    expect(summary(buildSections(data, TYPE_FILTERS[filter]))).toEqual(
      expected,
    );
  });

  it('returns no sections when nothing matches', () => {
    expect(
      buildSections({ ...data, transfers: [] }, TYPE_FILTERS.TRANSFERS),
    ).toEqual([]);
  });

  it('does not modify the input', () => {
    const copy = structuredClone(data);
    buildSections(data, TYPE_FILTERS.ALL);
    expect(data).toEqual(copy);
  });
});
