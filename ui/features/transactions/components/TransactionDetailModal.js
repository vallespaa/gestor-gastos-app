import { useState, useEffect, useRef } from 'react';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { useCategories } from '../../../../shared/context/CategoriesContext';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Dimensions,
  Pressable,
} from 'react-native';
import { useSaveMovement } from '../../../hooks/useSaveMovement';
import CategoryPicker from '../../../components/CategoryPicker';
import AccountPicker from '../../../components/AccountPicker';
import DateSelector from '../../../components/DateSelector';
import { parseAmount, roundAsShown } from '../../../../shared/utils/calculator';
import Modal from 'react-native-modal';
import { MaterialIcons } from '@expo/vector-icons';
import {
  COLORS,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

const screenHeight = Dimensions.get('window').height;

export default function TransactionDetailModal({
  isVisible,
  onClose,
  transaction,
}) {
  const { editTransaction, removeTransaction } = useFinancial();
  const { getCategories, getCategoryById } = useCategories();
  const { accounts, getAccountById } = useAccounts();

  const { isSaving, saveMovement } = useSaveMovement({ reusable: true });

  // Mientras se guarda se puede cerrar el detalle y abrir otra transacción. Al
  // terminar no hay que cerrar esa.
  const shownId = useRef(null);
  shownId.current = transaction?.id;
  const closeIfStillShown = () => {
    if (shownId.current === transaction.id) onClose();
  };

  const [categories, setCategories] = useState([]);

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(new Date());
  const [note, setNote] = useState('');

  useEffect(() => {
    if (transaction) {
      setCategories(getCategories(transaction.type));

      setAmount(String(roundAsShown(transaction.amount)).replace('.', ','));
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

    await saveMovement(() => editTransaction(updated), {
      onSaved: closeIfStillShown,
      failureMessage: 'No se pudo actualizar la transacción.',
    });
  };

  const handleDelete = async () => {
    if (!transaction) return; // cerrándose

    await saveMovement(() => removeTransaction(transaction.id), {
      onSaved: closeIfStillShown,
      failureMessage: 'No se pudo eliminar la transacción.',
    });
  };

  return (
    <Modal
      isVisible={isVisible}
      onBackdropPress={onClose}
      onSwipeComplete={onClose}
      swipeDirection="down"
      style={styles.modal}
      propagateSwipe
    >
      <View style={styles.container}>
        <View style={styles.content}>
          <TextInput
            style={styles.input}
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
            selectedAccount={accountId}
            onAccountChange={setAccountId}
          />

          <DateSelector date={date} setDate={setDate} />

          <TextInput
            style={[styles.input, styles.notesInput]}
            placeholder="Notas"
            value={note}
            onChangeText={setNote}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.buttonRow}>
          <Pressable
            style={[styles.updateButton, isSaving && styles.disabled]}
            onPress={handleUpdate}
            disabled={isSaving}
          >
            <Text style={styles.updateText}>ACTUALIZAR TRANSACCIÓN</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Eliminar transacción"
            style={[styles.deleteButton, isSaving && styles.disabled]}
            onPress={handleDelete}
            disabled={isSaving}
          >
            <MaterialIcons name="delete" size={24} color={COLORS.white} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  container: {
    height: screenHeight * 0.5,
    padding: SPACING.md,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    paddingBottom: SPACING.md,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    marginBottom: SPACING.sm,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  notesInput: {
    flex: 1,
    minHeight: 100,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
  },
  updateButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  disabled: {
    opacity: 0.5,
  },
  updateText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  deleteButton: {
    width: 50,
    height: 50,
    backgroundColor: '#F44336',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
