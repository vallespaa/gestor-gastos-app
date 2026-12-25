import { useState } from 'react';
import { Alert } from 'react-native';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { useFinancial } from '../../../../shared/context/FinancialContext';
import { LOAD_STATUS } from '../../../../shared/context/useStoredList';
import { ValidationError } from '../../../../app/domain/errors/ValidationError';
import { roundAsShown } from '../../../../shared/utils/calculator';
import { getBalanceDifference } from '../utils/getBalanceDifference';
import { parseBalance } from '../utils/parseBalance';

export function useAccountForm(editingAccount, navigation, runLocked) {
  const { addAccount, editAccount } = useAccounts();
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

  // Devuelve si se ha guardado la cuenta, aunque falle su saldo: repetir el alta
  // diría que el nombre ya existe.
  const save = async () => {
    const goBackButton = [{ text: 'OK', onPress: () => navigation.goBack() }];

    const isBalanceTyped = typedBalance !== null && currentBalance !== null;

    if (isBalanceTyped && balanceAmount === null) {
      Alert.alert(
        'Error',
        balanceWarning ?? 'El balance no es un número válido',
      );
      return false;
    }

    // Se calcula al guardar para que siempre parta del balance real
    const difference = isBalanceTyped
      ? getBalanceDifference(balanceAmount, currentBalance)
      : 0;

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
    }
    return isAccountSaved;
  };

  return {
    accountName,
    balance,
    balanceAmount,
    balanceLoad,
    isEditing,

    setAccountName,
    setBalance: setTypedBalance,
    handleSave: () => runLocked(save),
  };
}
