import { useFilteredTransactions } from '../../../hooks/useFilteredTransactions';
import { useExpenseSummary } from '../hooks/useExpenseSummary';
import PieChart from 'react-native-pie-chart';
import { View, Dimensions, Pressable } from 'react-native';
import Text from '../../../components/ThemedText';
import { format, addDays, addWeeks, addMonths, addYears } from 'date-fns';
import { es } from 'date-fns/locale';
import { getWeekRange } from '../../../../shared/utils/dateUtils';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import { getCategoryBorder } from '../../../../shared/styles/category';
import {
  FONT_SIZES,
  SPACING,
  BORDER_RADIUS,
} from '../../../../shared/styles/global';

// Una parte que existe nunca se lee como «0 %».
const sayPercentage = (percentage) =>
  percentage > 0 && Math.round(percentage) === 0
    ? 'menos del 1 %'
    : `${Math.round(percentage)} %`;

const screenWidth = Dimensions.get('window').width;

export default function CategorySummary({
  transactions,
  tab,
  period,
  selectedDate,
  setSelectedDate,
}) {
  const styles = useStyles();
  const filteredTransactions = useFilteredTransactions(
    transactions,
    tab,
    period,
    selectedDate,
  );
  const { total, categories } = useExpenseSummary(filteredTransactions);

  const series = categories.map((category) => {
    return {
      value: category.amount,
      color: category.color,
    };
  });

  const handlePrev = () => {
    if (period === 'DAY') setSelectedDate((prev) => addDays(prev, -1));
    else if (period === 'WEEK') setSelectedDate((prev) => addWeeks(prev, -1));
    else if (period === 'MONTH') setSelectedDate((prev) => addMonths(prev, -1));
    else if (period === 'YEAR') setSelectedDate((prev) => addYears(prev, -1));
  };

  const handleNext = () => {
    if (period === 'DAY') setSelectedDate((prev) => addDays(prev, 1));
    else if (period === 'WEEK') setSelectedDate((prev) => addWeeks(prev, 1));
    else if (period === 'MONTH') setSelectedDate((prev) => addMonths(prev, 1));
    else if (period === 'YEAR') setSelectedDate((prev) => addYears(prev, 1));
  };

  return (
    <View style={styles.container}>
      <View style={styles.periodRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Periodo anterior"
          onPress={handlePrev}
          style={styles.arrowBtn}
        >
          <Text style={styles.arrowText}>{'<'}</Text>
        </Pressable>
        <PeriodTitle period={period} date={selectedDate} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Periodo siguiente"
          onPress={handleNext}
          style={styles.arrowBtn}
        >
          <Text style={styles.arrowText}>{'>'}</Text>
        </Pressable>
      </View>
      {series.length > 0 ? (
        // Lo que enseña se lee en las filas.
        <View aria-hidden>
          <CategoryPie series={series} size={screenWidth - 120} />
        </View>
      ) : (
        <Text style={styles.noDataText}>No hay datos para mostrar.</Text>
      )}

      <View style={styles.summary}>
        {categories.map((cat, index) => {
          const percentage = (cat.amount / total) * 100;

          return (
            <View
              key={index}
              accessible
              accessibilityLabel={`${cat.name}, ${cat.amount.toFixed(2)} €, ${sayPercentage(percentage)}`}
              style={styles.summaryRow}
            >
              <Text style={styles.catName}>{cat.name}</Text>
              <View style={styles.barContainer} aria-hidden>
                <View
                  style={[
                    styles.barFill,
                    { width: `${percentage}%`, backgroundColor: cat.color },
                  ]}
                />
              </View>
              <Text style={styles.catAmount}>{cat.amount.toFixed(2)}€</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// `PieChart` no sabe pintar bordes: con uno, el disco de ese color que va detrás
// asoma alrededor y entre las porciones.
function CategoryPie({ series, size }) {
  const { categoryBorder } = useColors();
  if (!categoryBorder)
    return <PieChart series={series} widthAndHeight={size} />;

  return (
    <View
      style={{
        padding: 1,
        borderRadius: size / 2,
        backgroundColor: categoryBorder,
      }}
    >
      <PieChart series={series} widthAndHeight={size - 2} padAngle={2 / size} />
    </View>
  );
}

function PeriodTitle({ period, date }) {
  const styles = useStyles();
  if (period === 'DAY') {
    return (
      <Text style={styles.periodText} accessibilityLiveRegion="polite">
        {format(date, 'EEEE, dd/MM/y', { locale: es })}
      </Text>
    );
  } else if (period === 'WEEK') {
    const { start, end } = getWeekRange(date);
    return (
      <Text style={styles.periodText} accessibilityLiveRegion="polite">
        {format(start, 'dd/MM/y')} - {format(end, 'dd/MM/y')}
      </Text>
    );
  } else if (period === 'MONTH') {
    return (
      <Text style={styles.periodText} accessibilityLiveRegion="polite">
        {format(date, 'MMMM y', { locale: es })}
      </Text>
    );
  } else if (period === 'YEAR') {
    return (
      <Text style={styles.periodText} accessibilityLiveRegion="polite">
        {format(date, 'y', { locale: es })}
      </Text>
    );
  }
  return null;
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    marginTop: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noDataText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
  },
  summary: {
    marginTop: SPACING.lg,
    width: '100%',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.card,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  catName: {
    flex: 1.2,
    fontSize: FONT_SIZES.sm,
  },
  barContainer: {
    flex: 3,
    height: 10,
    backgroundColor: COLORS.barTrack,
    borderRadius: BORDER_RADIUS.sm,
    overflow: 'hidden',
  },
  barFill: {
    ...getCategoryBorder(COLORS),
    height: '100%',
    borderRadius: BORDER_RADIUS.sm,
  },
  catAmount: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.accent,
    textAlign: 'right',
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  periodText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.accent,
    textAlign: 'center',
    marginHorizontal: SPACING.md,
  },
  arrowBtn: {
    padding: 10,
  },
  arrowText: {
    fontSize: 24,
    color: COLORS.accent,
    fontWeight: 'bold',
  },
}));
