import { useState } from 'react';
import { useFinancial } from '../../../shared/context/FinancialContext';
import { useAccounts } from '../../../shared/context/AccountsContext';
import { useCategories } from '../../../shared/context/CategoriesContext';
import { combineLoads } from '../../../shared/context/useStoredList';
import { useTransactions } from './hooks/useTransactions';
import ThemedView from '../../components/ThemedView';
import TransactionsList from './components/TransactionsList';
import TypeFilterChips from './components/TypeFilterChips';
import { TYPE_FILTERS } from './utils/buildSections';
import FloatingAddButton from '../overview/components/FloatingAddButton';
import { useBalanceHeader } from '../../hooks/useBalanceHeader';
import { FONT_SIZES } from '../../../shared/styles/global';

export default function TransactionsScreen({ navigation }) {
  // Las filas necesitan la cuenta y la categoría de cada movimiento
  const load = combineLoads(useFinancial(), useAccounts(), useCategories());
  const [filter, setFilter] = useState(TYPE_FILTERS.ALL);
  const { sections } = useTransactions(filter);

  useBalanceHeader(navigation, FONT_SIZES.lg);

  return (
    <ThemedView withPadding={false}>
      <TypeFilterChips filter={filter} setFilter={setFilter} />
      <TransactionsList
        sections={sections}
        load={load}
        emptyMessage={
          filter === TYPE_FILTERS.ALL
            ? 'No hay transacciones registradas.'
            : 'No hay movimientos de este tipo'
        }
      />
      <FloatingAddButton />
    </ThemedView>
  );
}
