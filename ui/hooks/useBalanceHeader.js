import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFinancial } from '../../shared/context/FinancialContext';
import { LOAD_STATUS } from '../../shared/context/useStoredList';
import { COLORS, FONT_SIZES } from '../../shared/styles/global';

// Pone el balance total en la cabecera, o por qué no se puede mostrar.
export function useBalanceHeader(navigation, fontSize) {
  const { status, totalBalance } = useFinancial();

  useEffect(() => {
    const renderTitle = () => {
      if (status === LOAD_STATUS.READY) {
        return (
          <Text style={[styles.balance, { fontSize }]}>
            {totalBalance.toFixed(2)}€
          </Text>
        );
      }
      return (
        <Text style={styles.status}>
          {status === LOAD_STATUS.LOADING ? 'Cargando…' : 'Saldo no disponible'}
        </Text>
      );
    };

    navigation.setOptions({ headerTitle: () => <View>{renderTitle()}</View> });
  }, [status, totalBalance, navigation, fontSize]);
}

const styles = StyleSheet.create({
  balance: {
    fontWeight: 'bold',
  },
  status: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
  },
});
