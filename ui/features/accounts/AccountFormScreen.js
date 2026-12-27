import { View, ScrollView } from 'react-native';
import Text from '../../components/ThemedText';
import ThemedView from '../../components/ThemedView';
import AccountCard from './components/AccountCard';
import AccountNameInput from './components/AccountNameInput';
import BalanceInput from './components/BalanceInput';
import DeleteAccountModal from './components/DeleteAccountModal';
import { useFormLock } from '../../hooks/useFormLock';
import { useAccountDeletion } from './hooks/useAccountDeletion';
import { useAccountForm } from './hooks/useAccountForm';
import { useAccountFormHeader } from './hooks/useAccountFormHeader';
import { createThemedStyles } from '../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../shared/styles/global';

export default function AccountFormScreen({ navigation, route }) {
  const styles = useStyles();
  const editingAccount = route?.params?.account;

  // Guardar y eliminar comparten bloqueo: nunca van a la vez.
  const { isBusy, runLocked } = useFormLock();
  const {
    accountName,
    balance,
    balanceAmount,
    balanceLoad,
    isEditing,
    setAccountName,
    setBalance,
    handleSave,
  } = useAccountForm(editingAccount, navigation, runLocked);
  const deletion = useAccountDeletion(editingAccount, navigation, runLocked);

  useAccountFormHeader({
    navigation,
    isEditing,
    isLoading: isBusy,
    onSave: handleSave,
    onDelete: deletion.startDeletion,
  });

  return (
    <ThemedView>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.previewSection}>
          <Text style={styles.sectionTitle}>Vista previa</Text>
          <AccountCard
            account={{ name: accountName || 'Nombre de cuenta' }}
            balance={balanceAmount}
          />
        </View>

        <View style={styles.formSection}>
          <AccountNameInput
            value={accountName}
            onChangeText={setAccountName}
            maxLength={30}
          />

          <BalanceInput
            value={balance}
            onChangeText={setBalance}
            isEditing={isEditing}
            load={balanceLoad}
          />
        </View>
      </ScrollView>

      <DeleteAccountModal
        accountName={editingAccount?.name}
        {...deletion.panel}
      />
    </ThemedView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    paddingVertical: SPACING.md,
  },
  previewSection: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
  },
  formSection: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
}));
