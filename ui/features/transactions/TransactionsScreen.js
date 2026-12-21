import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFinancial } from '../../../shared/context/FinancialContext';
import { useTransactions } from './hooks/useTransactions';
import ThemedView from '../../components/ThemedView';
import TransactionsList from './components/TransactionsList';
import TypeFilterChips from './components/TypeFilterChips';
import { TYPE_FILTERS } from './utils/buildSections';
import FloatingAddButton from '../overview/components/FloatingAddButton';
import { FONT_SIZES } from '../../../shared/styles/global';

export default function TransactionsScreen({ navigation }) {
  const { totalBalance } = useFinancial();
  const [filter, setFilter] = useState(TYPE_FILTERS.ALL);
  const { sections } = useTransactions(filter);

  useEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <View>
          <Text style={styles.headerTitle}>{totalBalance.toFixed(2)}€</Text>
        </View>
      ),
    });
  }, [totalBalance, navigation]);

  return (
    <ThemedView withPadding={false}>
      <TypeFilterChips filter={filter} setFilter={setFilter} />
      <TransactionsList
        sections={sections}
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

const styles = StyleSheet.create({
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
  },
});
