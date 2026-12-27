import { useState, useEffect } from 'react';
import TextInput from '../../../components/ThemedTextInput';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { parseAmount } from '../../../../shared/utils/calculator';
import AccountPicker from '../../../components/AccountPicker';
import DateSelector from '../../../components/DateSelector';
import { useMovementDetail } from '../hooks/useMovementDetail';
import { toAmountText, toStoredDate } from '../utils/movementFields';
import MovementDetailModal, { useDetailStyles } from './MovementDetailModal';

export default function TransferDetailModal({ isVisible, onClose, transfer }) {
  const detailStyles = useDetailStyles();
  const { editTransfer, removeTransfer } = useFinancial();
  const { accounts, getAccountById } = useAccounts();
  const { isSaving, save, askAndDelete } = useMovementDetail(transfer, onClose);

  const [amount, setAmount] = useState('');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [date, setDate] = useState(new Date());
  const [note, setNote] = useState('');

  useEffect(() => {
    if (transfer) {
      setAmount(toAmountText(transfer.amount));
      setFromAccountId(transfer.fromAccountId);
      setToAccountId(transfer.toAccountId);
      setDate(new Date(transfer.date));
      setNote(transfer.note || '');
    }
  }, [transfer]);

  const handleUpdate = async () => {
    if (!transfer) return; // cerrándose

    const { value: parsedAmount, warning } = parseAmount(amount);
    if (parsedAmount === null || parsedAmount <= 0) {
      alert(warning ?? 'Por favor ingresa una cantidad válida.');
      return;
    }

    const fromAccount = getAccountById(fromAccountId);
    const toAccount = getAccountById(toAccountId);
    if (!fromAccount || !toAccount) {
      alert('Selecciona dos cuentas válidas');
      return;
    }
    if (fromAccount === toAccount) {
      alert('La cuenta origen y destino deben ser diferentes');
      return;
    }

    const updated = {
      ...transfer,
      amount: parsedAmount,
      fromAccountId: fromAccount.id,
      toAccountId: toAccount.id,
      date: toStoredDate(date, transfer.date),
      note,
    };

    await save(
      () => editTransfer(updated),
      'No se pudo actualizar la transferencia.',
    );
  };

  const handleDelete = () =>
    askAndDelete(removeTransfer, {
      title: 'Eliminar transferencia',
      question:
        '¿Estás seguro que deseas eliminar esta transferencia? No se puede deshacer.',
      failureMessage: 'No se pudo eliminar la transferencia.',
    });

  return (
    <MovementDetailModal
      isVisible={isVisible}
      onClose={onClose}
      isSaving={isSaving}
      updateLabel="ACTUALIZAR TRANSFERENCIA"
      onUpdate={handleUpdate}
      deleteLabel="Eliminar transferencia"
      onDelete={handleDelete}
    >
      <TextInput
        style={detailStyles.input}
        name="Cantidad (€)"
        placeholder="Cantidad (€)"
        value={amount}
        onChangeText={setAmount}
        keyboardType="numeric"
      />

      <AccountPicker
        accounts={accounts}
        testID="detalle-cuenta-origen"
        label="Cuenta de origen"
        selectedAccount={fromAccountId}
        onAccountChange={setFromAccountId}
      />

      <AccountPicker
        accounts={accounts}
        testID="detalle-cuenta-destino"
        label="Cuenta de destino"
        selectedAccount={toAccountId}
        onAccountChange={setToAccountId}
      />

      <DateSelector date={date} setDate={setDate} />

      <TextInput
        style={[detailStyles.input, detailStyles.notesInput]}
        name="Notas"
        placeholder="Notas"
        value={note}
        onChangeText={setNote}
        multiline
        textAlignVertical="top"
      />
    </MovementDetailModal>
  );
}
