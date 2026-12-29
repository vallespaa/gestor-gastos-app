import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppModal from './AppModal';
import Text from './ThemedText';
import { MaterialIcons } from '@expo/vector-icons';
import { addMonths, addYears, isSameDay } from 'date-fns';
import {
  getMonthWeeks,
  pickDay,
  startOfShownMonth,
} from '../../shared/utils/calendar';
import {
  capitalize,
  formatFullDate,
  formatMonth,
} from '../../shared/utils/dateUtils';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS, FONT_SIZES } from '../../shared/styles/global';

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const TOUCH_SIZE = 44;

function Stepper({ title, unit, onStep }) {
  const COLORS = useColors();
  const styles = useStyles();
  const arrow = (icon, label, amount) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
      onPress={() => onStep(amount)}
    >
      <MaterialIcons name={icon} size={28} color={COLORS.text} />
    </Pressable>
  );

  return (
    <View style={styles.row}>
      {arrow('chevron-left', `${unit} anterior`, -1)}
      <View style={styles.titleContainer} aria-live="polite">
        <Text style={styles.title}>{title}</Text>
      </View>
      {arrow('chevron-right', `${unit} siguiente`, 1)}
    </View>
  );
}

function Day({ day, isSelected, isToday, onPress }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={formatFullDate(day)}
      aria-selected={isSelected}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={[styles.day, isSelected && styles.selectedDay]}>
        <Text
          style={[
            styles.dayText,
            isToday && styles.todayText,
            isSelected && styles.selectedDayText,
          ]}
        >
          {day.getDate()}
        </Text>
      </View>
    </Pressable>
  );
}

// Se monta al abrir: así empieza siempre en el mes de la fecha y con el día de
// hoy al día, aunque la app lleve abierta desde ayer.
function Calendar({ date, onSelect, onClose }) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const [month, setMonth] = useState(() => startOfShownMonth(date));
  const [today] = useState(() => new Date());

  return (
    <View style={[styles.container, { paddingBottom: SPACING.md + bottom }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar calendario"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View style={styles.card}>
        <ScrollView style={styles.month}>
          <Stepper
            title={String(month.getFullYear())}
            unit="Año"
            onStep={(amount) => setMonth((shown) => addYears(shown, amount))}
          />
          <Stepper
            title={capitalize(formatMonth(month))}
            unit="Mes"
            onStep={(amount) => setMonth((shown) => addMonths(shown, amount))}
          />

          {/* El lector de pantalla ya lee el día de la semana en cada día. */}
          <View style={styles.row} aria-hidden>
            {WEEKDAYS.map((weekday) => (
              <Text key={weekday} style={styles.weekday}>
                {weekday}
              </Text>
            ))}
          </View>

          {getMonthWeeks(month).map((week, i) => (
            <View key={i} style={styles.row}>
              {week.map((day, j) =>
                day ? (
                  <Day
                    key={j}
                    day={day}
                    isSelected={isSameDay(day, date)}
                    isToday={isSameDay(day, today)}
                    onPress={() => onSelect(pickDay(date, day))}
                  />
                ) : (
                  <View key={j} style={styles.cell} />
                ),
              )}
            </View>
          ))}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.todayButton,
            pressed && styles.pressed,
          ]}
          onPress={() => onSelect(pickDay(date, new Date()))}
        >
          <Text style={styles.todayButtonText}>Hoy</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Se abre también encima de un detalle, y «atrás» cierra solo el de arriba.
export default function CalendarModal({ isVisible, date, onSelect, onClose }) {
  const styles = useStyles();
  return (
    <AppModal
      visible={isVisible}
      background={styles.background}
      animationType="fade"
      onRequestClose={onClose}
    >
      {isVisible && (
        <Calendar date={date} onSelect={onSelect} onClose={onClose} />
      )}
    </AppModal>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  background: {
    backgroundColor: COLORS.calendarOverlay,
    opacity: 0.4,
  },
  card: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 400,
    maxHeight: '100%',
    padding: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
  },
  month: {
    // Si no cabe se desplaza el mes, y «Hoy» sigue a la vista.
    flexGrow: 0,
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
  arrow: {
    width: 48,
    height: TOUCH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
  },
  weekday: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    minHeight: TOUCH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BORDER_RADIUS.xl,
  },
  selectedDay: {
    backgroundColor: COLORS.primary,
  },
  dayText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
  },
  todayText: {
    fontWeight: 'bold',
    textDecorationLine: 'underline',
  },
  selectedDayText: {
    color: COLORS.onFill,
  },
  todayButton: {
    minHeight: TOUCH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  todayButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.accent,
  },
}));
