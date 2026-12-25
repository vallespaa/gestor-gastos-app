import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useFinancial } from '../../../shared/context/FinancialContext';
import { useCategories } from '../../../shared/context/CategoriesContext';
import {
  LOAD_STATUS,
  combineLoads,
} from '../../../shared/context/useStoredList';
import { ScrollView, StyleSheet } from 'react-native';
import ThemedView from '../../components/ThemedView';
import LoadNotice from '../../components/LoadNotice';
import TabSelector from '../../components/TabSelector';
import CategorySummary from './components/CategorySummary';
import FloatingAddButton from './components/FloatingAddButton';
import { useBalanceHeader } from '../../hooks/useBalanceHeader';
import { useOverviewDate } from './hooks/useOverviewDate';
import { FONT_SIZES } from '../../../shared/styles/global';

export default function OverviewScreen({ route }) {
  const navigation = useNavigation();

  const { period } = route.params;
  const [tab, setTab] = useState('GASTOS');
  // Aquí y no en el resumen, que se desmonta mientras se vuelven a cargar los
  // datos: así se conserva el periodo que se estaba viendo.
  const [selectedDate, setSelectedDate] = useOverviewDate(period);
  const financial = useFinancial();
  const load = combineLoads(financial, useCategories());

  useBalanceHeader(navigation, FONT_SIZES.xl);

  return (
    <ThemedView>
      <ScrollView style={styles.scrollView}>
        <TabSelector tab={tab} setTab={setTab} />

        {load.status === LOAD_STATUS.READY ? (
          <CategorySummary
            transactions={financial.transactions}
            tab={tab}
            period={period}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
          />
        ) : (
          <LoadNotice load={load} />
        )}
      </ScrollView>

      <FloatingAddButton />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
});
