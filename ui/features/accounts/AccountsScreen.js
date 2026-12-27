import { useLayoutEffect } from 'react';
import { useFinancial } from '../../../shared/context/FinancialContext';
import { useAccounts } from '../../../shared/context/AccountsContext';
import {
  LOAD_STATUS,
  combineLoads,
} from '../../../shared/context/useStoredList';
import { View, FlatList, Pressable } from 'react-native';
import Text from '../../components/ThemedText';
import ThemedView from '../../components/ThemedView';
import LoadNotice from '../../components/LoadNotice';
import AccountCard from './components/AccountCard';
import OrphanMovements from './components/OrphanMovements';
import { Ionicons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../shared/styles/global';

export default function AccountsScreen({ navigation }) {
  const COLORS = useColors();
  const styles = useStyles();
  const accountsLoad = useAccounts();
  const financial = useFinancial();
  const { accounts } = accountsLoad;
  const { getAccountBalance } = financial;
  const load = combineLoads(accountsLoad, financial);

  const totalBalance = accounts.reduce(
    (acc, account) => acc + getAccountBalance(account.id),
    0,
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerButtonsContainer}>
          <Pressable
            style={({ pressed }) => [
              styles.headerButton,
              { opacity: pressed ? 0.5 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Nueva transferencia"
            onPress={() => navigation.navigate('TransferForm')}
          >
            <Ionicons name="swap-horizontal" size={22} color={COLORS.text} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.headerButton,
              { opacity: pressed ? 0.5 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Nueva cuenta"
            onPress={() => navigation.navigate('AccountForm')}
          >
            <Ionicons name="add" size={22} color={COLORS.text} />
          </Pressable>
        </View>
      ),
    });
  }, [navigation, COLORS, styles]);

  return (
    <ThemedView>
      <View style={styles.totalContainer}>
        <Text style={styles.totalLabel}>TOTAL:</Text>
        <Text style={styles.totalValue}>
          {load.status === LOAD_STATUS.READY
            ? `${totalBalance.toFixed(2)} €`
            : '—'}
        </Text>
      </View>
      <LoadNotice load={load} />
      <OrphanMovements navigation={navigation} />
      <FlatList
        data={accounts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const balance = getAccountBalance(item.id);
          return (
            <AccountCard
              account={item}
              balance={balance}
              onPress={() =>
                navigation.navigate('AccountForm', { account: item })
              }
            />
          );
        }}
      />
    </ThemedView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  headerButtonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.xl,
  },
  totalLabel: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  totalValue: {
    color: COLORS.text,
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    marginLeft: SPACING.xs,
  },
  list: {
    gap: SPACING.md,
  },
}));
