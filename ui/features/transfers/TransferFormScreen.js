import { useState } from 'react';
import { Button } from 'react-native';
import TextInput from '../../components/ThemedTextInput';
import { useAccounts } from '../../../shared/context/AccountsContext';
import { useFinancial } from '../../../shared/context/FinancialContext';
import { LOAD_STATUS } from '../../../shared/context/useStoredList';
import { useSaveMovement } from '../../hooks/useSaveMovement';
import ThemedView from '../../components/ThemedView';
import LoadNotice from '../../components/LoadNotice';
import AccountPicker from '../../components/AccountPicker';
import DateSelector from '../../components/DateSelector';
import { parseAmount } from '../../../shared/utils/calculator';
import {
  createThemedStyles,
  useColors,
} from '../../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS } from '../../../shared/styles/global';

export default function TransferFormScreen({ navigation }) {
  const COLORS = useColors();
  const styles = useStyles();
  const { addTransfer } = useFinancial();
  const accountsLoad = useAccounts();
  const { accounts, getAccountById } = accountsLoad;
  const { isSaving, saveMovement } = useSaveMovement();

  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date());
  const [note, setNote] = useState('');

  const handleAddTransfer = async () => {
    const fromAccount = getAccountById(fromAccountId);
    const toAccount = getAccountById(toAccountId);

    const { value: parsedAmount, warning } = parseAmount(amount);
    if (parsedAmount === null || parsedAmount <= 0) {
      alert(warning ?? 'Por favor ingresa una cantidad válida.');
      return;
    }

    if (!fromAccount || !toAccount) {
      alert('Selecciona dos cuentas válidas');
      return;
    }
    if (fromAccount === toAccount) {
      alert('La cuenta origen y destino deben ser diferentes');
      return;
    }

    const newTransfer = {
      id: String(Date.now()),
      fromAccountId: fromAccount.id,
      toAccountId: toAccount.id,
      amount: parsedAmount,
      date: date.toISOString(),
      note,
    };

    await saveMovement(() => addTransfer(newTransfer), {
      onSaved: () => navigation.goBack(),
      failureMessage: 'No se pudo guardar la transferencia.',
    });
  };

  return (
    <ThemedView>
      <TextInput
        style={styles.amountInput}
        name="Cantidad (€)"
        placeholder="Cantidad (€)"
        placeholderTextColor={COLORS.textMuted}
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
      />

      {accountsLoad.status === LOAD_STATUS.READY ? (
        <>
          <AccountPicker
            accounts={accounts}
            testID="cuenta-origen"
            label="Cuenta de origen"
            selectedAccount={fromAccountId}
            onAccountChange={setFromAccountId}
          />

          <AccountPicker
            accounts={accounts}
            testID="cuenta-destino"
            label="Cuenta de destino"
            selectedAccount={toAccountId}
            onAccountChange={setToAccountId}
          />
        </>
      ) : (
        <LoadNotice load={accountsLoad} />
      )}

      <DateSelector date={date} setDate={setDate} />

      <TextInput
        style={styles.noteInput}
        name="Notas"
        placeholder="Notas"
        placeholderTextColor={COLORS.textMuted}
        value={note}
        onChangeText={setNote}
        multiline
        textAlignVertical="top"
      />

      <Button
        title="Agregar"
        color={COLORS.primary}
        onPress={handleAddTransfer}
        disabled={isSaving}
      />
    </ThemedView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  amountInput: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginVertical: SPACING.md,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  noteInput: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
}));
