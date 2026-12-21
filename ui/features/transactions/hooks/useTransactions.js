import { useFinancial } from '../../../../shared/context/FinancialContext';
import { buildSections } from '../utils/buildSections';

export const useTransactions = (filter) => {
  const { transactions, transfers, adjustments } = useFinancial();

  return {
    sections: buildSections({ transactions, transfers, adjustments }, filter),
  };
};
