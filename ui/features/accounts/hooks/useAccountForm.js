import { useState } from 'react';
import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { LOAD_STATUS } from '../../../../shared/context/useStoredList';
import { DeletionBlockedError } from '../../../../app/domain/errors/DeletionBlockedError';
import { ValidationError } from '../../../../app/domain/errors/ValidationError';
import { roundAsShown } from '../../../../shared/utils/calculator';
import { getBalanceDifference } from '../utils/getBalanceDifference';
import { parseBalance } from '../utils/parseBalance';

export function useAccountForm(editingAccount, navigation) {
  const { addAccount, editAccount, removeAccount } = useAccounts();
  const { addAdjustment, getAccountBalance, status, retry } = useFinancial();

  const isEditing = !!editingAccount;
  const [accountName, setAccountName] = useState(editingAccount?.name || '');

  // null hasta que el usuario escribe un balance. Mientras tanto se muestra el
  // real, que también es null, y no se puede editar, hasta que carga.
  const [typedBalance, setTypedBalance] = useState(null);
  const currentBalance = isEditing ? getAccountBalance(editingAccount.id) : 0;
  const balance =
    currentBalance === null
      ? null
      : (typedBalance ?? String(roundAsShown(currentBalance)));
  // Sin importe (null) si no se conoce el balance o el texto no es válido
  const { value: balanceAmount, warning: balanceWarning } =
    balance === null ? { value: null } : parseBalance(balance);
  const balanceLoad = {
    status: isEditing ? status : LOAD_STATUS.READY,
    retry,
  };

  const [isLoading, setIsLoading] = useState(false);

  const saveAccount = async () => {
    const name = accountName.trim();

    if (isEditing) {
      await editAccount({ ...editingAccount, name });
      return editingAccount.id;
    }

    const id = String(Date.now());
    await addAccount({ id, name });
    return id;
  };

  const saveAdjustment = async (accountId, amount) => {
    if (amount === 0) return;

    await addAdjustment({
      id: String(Date.now()),
      accountId,
      amount,
      date: Date.now(),
    });
  };

  const handleSave = async () => {
    const goBackButton = [{ text: 'OK', onPress: () => navigation.goBack() }];

    const isBalanceTyped = typedBalance !== null && currentBalance !== null;

    if (isBalanceTyped && balanceAmount === null) {
      Alert.alert(
        'Error',
        balanceWarning ?? 'El balance no es un número válido',
      );
      return;
    }

    // Se calcula al guardar para que siempre parta del balance real
    const difference = isBalanceTyped
      ? getBalanceDifference(balanceAmount, currentBalance)
      : 0;

    setIsLoading(true);
    let isAccountSaved = false;

    try {
      const accountId = await saveAccount();
      isAccountSaved = true;
      await saveAdjustment(accountId, difference);

      Alert.alert(
        'Éxito',
        isEditing
          ? 'Cuenta actualizada correctamente'
          : 'Cuenta creada correctamente',
        goBackButton,
      );
    } catch (error) {
      if (isAccountSaved) {
        Alert.alert(
          'Error',
          'La cuenta se ha guardado, pero no su saldo. Ábrela de nuevo para corregirlo.',
          goBackButton,
        );
      } else if (error instanceof ValidationError) {
        Alert.alert('Error', error.message);
      } else {
        Alert.alert(
          'Error',
          isEditing
            ? 'No se pudo actualizar la cuenta'
            : 'No se pudo crear la cuenta',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsLoading(true);

    try {
      await removeAccount(editingAccount.id);
      Alert.alert('Éxito', 'Cuenta eliminada correctamente', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      if (error instanceof DeletionBlockedError) {
        Alert.alert('No se puede eliminar', error.message);
      } else {
        Alert.alert('Error', 'No se pudo eliminar la cuenta');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return {
    accountName,
    balance,
    balanceAmount,
    balanceLoad,
    isLoading,
    isEditing,

    setAccountName,
    setBalance: setTypedBalance,
    handleSave,
    handleDelete,
  };
}
