import { useState, useEffect } from 'react';
import Text from '../../../components/ThemedText';
import TextInput from '../../../components/ThemedTextInput';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { parseAmount } from '../../../../shared/utils/calculator';
import AccountPicker from '../../../components/AccountPicker';
import DateSelector from '../../../components/DateSelector';
import { useMovementDetail } from '../hooks/useMovementDetail';
import { toAmountText, toStoredDate } from '../utils/movementFields';
import MovementDetailModal, { useDetailStyles } from './MovementDetailModal';

export default function AdjustmentDetailModal({
  isVisible,
  onClose,
  adjustment,
}) {
  const detailStyles = useDetailStyles();
  const { editAdjustment, removeAdjustment } = useFinancial();
  const { accounts, getAccountById } = useAccounts();
  const { isSaving, save, askAndDelete } = useMovementDetail(
    adjustment,
    onClose,
  );

  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(new Date());

  useEffect(() => {
    if (adjustment) {
      setAmount(toAmountText(adjustment.amount));
      setAccountId(adjustment.accountId);
      setDate(new Date(adjustment.date));
    }
  }, [adjustment]);

  const handleUpdate = async () => {
    if (!adjustment) return; // cerrándose

    const { value: parsedAmount, warning } = parseAmount(amount, {
      signed: true,
    });
    if (parsedAmount === null) {
      alert(warning ?? 'Por favor ingresa una cantidad válida.');
      return;
    }
    if (parsedAmount === 0) {
      alert('El importe no puede ser 0. Para quitar el ajuste, elimínalo.');
      return;
    }

    const account = getAccountById(accountId);
    if (!account) {
      alert('Por favor selecciona una cuenta válida.');
      return;
    }

    const updated = {
      ...adjustment,
      amount: parsedAmount,
      accountId: account.id,
      date: toStoredDate(date, adjustment.date),
    };

    await save(
      () => editAdjustment(updated),
      'No se pudo actualizar el ajuste.',
    );
  };

  const handleDelete = () =>
    askAndDelete(removeAdjustment, {
      title: 'Eliminar ajuste',
      question:
        '¿Estás seguro que deseas eliminar este ajuste? No se puede deshacer.',
      failureMessage: 'No se pudo eliminar el ajuste.',
    });

  return (
    <MovementDetailModal
      isVisible={isVisible}
      onClose={onClose}
      isSaving={isSaving}
      updateLabel="ACTUALIZAR AJUSTE"
      onUpdate={handleUpdate}
      deleteLabel="Eliminar ajuste"
      onDelete={handleDelete}
    >
      <TextInput
        style={detailStyles.input}
        name="Importe del ajuste (€)"
        placeholder="Importe del ajuste (€)"
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
      />
      <Text style={detailStyles.hint}>
        Es lo que suma o resta a la cuenta, no su saldo.
      </Text>

      <AccountPicker
        accounts={accounts}
        testID="detalle-cuenta-ajuste"
        accessibilityLabel="Cuenta del ajuste"
        selectedAccount={accountId}
        onAccountChange={setAccountId}
      />

      <DateSelector date={date} setDate={setDate} />
    </MovementDetailModal>
  );
}
