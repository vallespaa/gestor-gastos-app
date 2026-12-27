import { useState, useEffect } from 'react';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { useCategories } from '../../../../shared/context/CategoriesContext';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import TextInput from '../../../components/ThemedTextInput';
import { useMovementDetail } from '../hooks/useMovementDetail';
import { toAmountText } from '../utils/movementFields';
import MovementDetailModal, { useDetailStyles } from './MovementDetailModal';
import CategoryPicker from '../../../components/CategoryPicker';
import AccountPicker from '../../../components/AccountPicker';
import DateSelector from '../../../components/DateSelector';
import { parseAmount } from '../../../../shared/utils/calculator';

export default function TransactionDetailModal({
  isVisible,
  onClose,
  transaction,
}) {
  const detailStyles = useDetailStyles();
  const { editTransaction, removeTransaction } = useFinancial();
  const { getCategories, getCategoryById } = useCategories();
  const { accounts, getAccountById } = useAccounts();

  const { isSaving, save, askAndDelete } = useMovementDetail(
    transaction,
    onClose,
  );

  const [categories, setCategories] = useState([]);

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(new Date());
  const [note, setNote] = useState('');

  useEffect(() => {
    if (transaction) {
      setCategories(getCategories(transaction.type));

      setAmount(toAmountText(transaction.amount));
      setCategoryId(transaction.category);
      setAccountId(transaction.account);
      setDate(new Date(transaction.date));
      setNote(transaction.note || '');
    }
  }, [transaction]);

  const handleUpdate = async () => {
    if (!transaction) return; // cerrándose

    const category = getCategoryById(categoryId);
    const account = getAccountById(accountId);

    const { value: parsedAmount, warning } = parseAmount(amount);
    if (parsedAmount === null || parsedAmount <= 0) {
      alert(warning ?? 'Por favor ingresa una cantidad válida.');
      return;
    }

    if (!category) {
      alert('Por favor selecciona una categoría válida.');
      return;
    }

    if (!account) {
      alert('Por favor selecciona una cuenta válida.');
      return;
    }

    const updated = {
      ...transaction,
      amount: parsedAmount,
      category: category.id,
      account: account.id,
      date: date.toISOString(),
      note,
    };

    await save(
      () => editTransaction(updated),
      'No se pudo actualizar la transacción.',
    );
  };

  const handleDelete = () =>
    askAndDelete(removeTransaction, {
      title: 'Eliminar transacción',
      question:
        '¿Estás seguro que deseas eliminar esta transacción? No se puede deshacer.',
      failureMessage: 'No se pudo eliminar la transacción.',
    });

  return (
    <MovementDetailModal
      isVisible={isVisible}
      onClose={onClose}
      isSaving={isSaving}
      updateLabel="ACTUALIZAR TRANSACCIÓN"
      onUpdate={handleUpdate}
      deleteLabel="Eliminar transacción"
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

      <CategoryPicker
        categories={categories}
        selectedCategory={categoryId}
        onCategoryChange={setCategoryId}
      />

      <AccountPicker
        accounts={accounts}
        accessibilityLabel="Cuenta"
        selectedAccount={accountId}
        onAccountChange={setAccountId}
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
