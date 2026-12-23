import { useState } from 'react';
import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { ValidationError } from '../../../../app/domain/errors/ValidationError';
import { getBalanceDifference } from '../utils/getBalanceDifference';
import { ACCOUNT_USAGE, getAccountUsage } from '../utils/getAccountUsage';

export function useAccountForm(editingAccount, navigation) {
  const { addAccount, editAccount, removeAccount } = useAccounts();
  const {
    transactions,
    transfers,
    addAdjustment,
    removeAdjustment,
    getAdjustmentsByAccount,
    getAccountBalance,
  } = useFinancial();

  const isEditing = !!editingAccount;
  const [accountName, setAccountName] = useState(editingAccount?.name || '');

  // null hasta que el usuario escribe un balance. Mientras tanto se muestra el
  // real, que puede cargarse después de abrir el formulario.
  const [typedBalance, setTypedBalance] = useState(null);
  const currentBalance = isEditing ? getAccountBalance(editingAccount.id) : 0;
  const balance = typedBalance ?? currentBalance;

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

  const deleteAccount = async () => {
    const adjustments = getAdjustmentsByAccount(editingAccount.id);

    for (const adjustment of adjustments) {
      await removeAdjustment(adjustment.id);
    }

    await removeAccount(editingAccount.id);
  };

  const handleSave = async () => {
    const goBackButton = [{ text: 'OK', onPress: () => navigation.goBack() }];

    // Se calcula al guardar para que siempre parta del balance real
    const difference =
      typedBalance === null
        ? 0
        : getBalanceDifference(typedBalance, currentBalance);

    if (difference === null) {
      Alert.alert('Error', 'El balance no es un número válido');
      return;
    }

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
    const usage = getAccountUsage(editingAccount.id, {
      transactions,
      transfers,
    });

    if (usage === ACCOUNT_USAGE.TRANSACTIONS) {
      Alert.alert(
        'No se puede eliminar',
        'Esta cuenta tiene transacciones asociadas. Cámbialas de cuenta o elimínalas antes de eliminar esta cuenta.',
      );
      return;
    }

    if (usage === ACCOUNT_USAGE.TRANSFERS) {
      Alert.alert(
        'No se puede eliminar',
        'Esta cuenta tiene transferencias asociadas. Elimina esas transferencias antes de eliminar esta cuenta.',
      );
      return;
    }

    setIsLoading(true);

    try {
      await deleteAccount();
      Alert.alert('Éxito', 'Cuenta eliminada correctamente', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert('Error', 'No se pudo eliminar la cuenta');
    } finally {
      setIsLoading(false);
    }
  };

  return {
    accountName,
    balance,
    isLoading,
    isEditing,

    setAccountName,
    setBalance: setTypedBalance,
    handleSave,
    handleDelete,
  };
}
