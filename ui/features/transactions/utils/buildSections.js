import { formatRelativeDate } from '../../../../shared/utils/dateUtils';

export const TYPE_FILTERS = {
  ALL: 'TODOS',
  EXPENSES: 'GASTOS',
  INCOME: 'INGRESOS',
  TRANSFERS: 'TRANSFERENCIAS',
  ADJUSTMENTS: 'AJUSTES',
};

const matchesFilter = (item, filter) => {
  switch (filter) {
    case TYPE_FILTERS.EXPENSES:
    case TYPE_FILTERS.INCOME:
      return item.source === 'transaction' && item.type === filter;
    case TYPE_FILTERS.TRANSFERS:
      return item.source === 'transfer';
    case TYPE_FILTERS.ADJUSTMENTS:
      return item.source === 'adjustment';
    default:
      return true;
  }
};

// Une los movimientos, aplica el filtro y los agrupa por día para SectionList
export const buildSections = (
  { transactions, transfers, adjustments },
  filter = TYPE_FILTERS.ALL,
) => {
  // Filtrar y ordenar por fecha descendente
  const items = [
    ...transactions.map((t) => ({ ...t, source: 'transaction' })),
    ...adjustments.map((a) => ({ ...a, source: 'adjustment' })),
    ...transfers.map((tr) => ({ ...tr, source: 'transfer' })),
  ]
    .filter((item) => matchesFilter(item, filter))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Agrupar por fecha
  const grouped = items.reduce((acc, item) => {
    const dateKey = formatRelativeDate(new Date(item.date));
    if (!acc[dateKey]) {
      acc[dateKey] = [];
    }
    acc[dateKey].push(item);
    return acc;
  }, {});

  // Transformar al formato de SectionList
  return Object.keys(grouped).map((dateKey) => ({
    title: dateKey,
    data: grouped[dateKey],
  }));
};
