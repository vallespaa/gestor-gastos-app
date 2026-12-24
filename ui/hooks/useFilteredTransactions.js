import { useMemo } from 'react';
import { getWeekRange } from '../../shared/utils/dateUtils';

export const useFilteredTransactions = (transactions, tab, period, date) => {
  return useMemo(() => {
    return transactions.filter((item) => {
      const itemDate = new Date(item.date);
      const isCorrectType = item.type === tab;

      if (!isCorrectType) return false;

      if (period === 'DAY') {
        return itemDate.toDateString() === date.toDateString();
      } else if (period === 'WEEK') {
        const { start, end } = getWeekRange(date);
        return itemDate >= start && itemDate <= end;
      } else if (period === 'MONTH') {
        return (
          itemDate.getMonth() === date.getMonth() &&
          itemDate.getFullYear() === date.getFullYear()
        );
      } else if (period === 'YEAR') {
        return itemDate.getFullYear() === date.getFullYear();
      }

      return false;
    });
  }, [transactions, tab, period, date]);
};
