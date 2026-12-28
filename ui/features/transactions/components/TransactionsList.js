import { useState } from 'react';
import { View, SectionList } from 'react-native';
import Text from '../../../components/ThemedText';
import { useCategories } from '../../../../shared/context/CategoriesContext';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { LOAD_STATUS } from '../../../../shared/context/useStoredList';
import LoadNotice from '../../../components/LoadNotice';
import TransactionDetailModal from './TransactionDetailModal';
import TransferDetailModal from './TransferDetailModal';
import AdjustmentDetailModal from './AdjustmentDetailModal';
import TransactionRow from './TransactionRow';
import TransferRow from './TransferRow';
import AdjustmentRow from './AdjustmentRow';
import { createThemedStyles } from '../../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../../shared/styles/global';

export default function TransactionsList({ sections, load, emptyMessage }) {
  const styles = useStyles();
  const { getCategoryById } = useCategories();
  const { getAccountById } = useAccounts();

  // La fila abierta. Cada detalle recibe solo las de su tipo.
  const [selected, setSelected] = useState(null);
  const close = () => setSelected(null);
  const selectedOf = (source) =>
    selected?.source === source ? selected : null;
  const transaction = selectedOf('transaction');
  const transfer = selectedOf('transfer');
  const adjustment = selectedOf('adjustment');

  const renderItem = ({ item }) => {
    switch (item.source) {
      case 'transaction':
        const category = getCategoryById(item.category);
        return (
          <TransactionRow
            transaction={item}
            category={category}
            account={getAccountById(item.account)}
            onPress={setSelected}
          />
        );

      case 'transfer':
        const fromAccount = getAccountById(item.fromAccountId);
        const toAccount = getAccountById(item.toAccountId);
        return (
          <TransferRow
            transfer={item}
            fromAccount={fromAccount}
            toAccount={toAccount}
            onPress={setSelected}
          />
        );

      case 'adjustment':
        const account = getAccountById(item.accountId);
        return (
          <AdjustmentRow
            adjustment={item}
            account={account}
            onPress={setSelected}
          />
        );

      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {load.status === LOAD_STATUS.READY ? (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={styles.sectionHeader}>{title}</Text>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{emptyMessage}</Text>}
        />
      ) : (
        <LoadNotice load={load} />
      )}

      {/* Siempre montados: si uno se cierra mientras guarda, sigue impidiendo
          guardar o borrar otro del mismo tipo hasta que termine */}
      <TransactionDetailModal
        isVisible={transaction !== null}
        onClose={close}
        transaction={transaction}
      />
      <TransferDetailModal
        isVisible={transfer !== null}
        onClose={close}
        transfer={transfer}
      />
      <AdjustmentDetailModal
        isVisible={adjustment !== null}
        onClose={close}
        adjustment={adjustment}
      />
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    flex: 1,
  },
  sectionHeader: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 8,
    paddingHorizontal: SPACING.md,
  },
  empty: {
    textAlign: 'center',
    marginTop: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
  },
}));
