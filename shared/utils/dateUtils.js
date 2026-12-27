import {
  format,
  isToday,
  isYesterday,
  isThisYear,
  isSameDay,
  isSameWeek,
  isSameMonth,
  isSameYear,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import { es } from 'date-fns/locale';

export const capitalize = (str) =>
  str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

// «viernes, 26 de diciembre de 2026»
export const formatFullDate = (date) =>
  format(date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es });

// «diciembre»
export const formatMonth = (date) => format(date, 'LLLL', { locale: es });

export const formatRelativeDate = (date) => {
  if (!date) return 'Seleccionar fecha';
  if (isToday(date)) return 'Hoy';
  if (isYesterday(date)) return 'Ayer';
  if (isThisYear(date)) {
    return capitalize(format(date, "EEEE, d 'de' MMMM", { locale: es }));
  }
  return capitalize(formatFullDate(date));
};

// De lunes a domingo, con los dos días completos en la hora del teléfono. La
// usan el título y los importes de «Semana», para que digan lo mismo.
export const getWeekRange = (date) => ({
  start: startOfWeek(date, { weekStartsOn: 1 }),
  end: endOfWeek(date, { weekStartsOn: 1 }),
});

const SAME_PERIOD = {
  DAY: isSameDay,
  WEEK: (a, b) => isSameWeek(a, b, { weekStartsOn: 1 }),
  MONTH: isSameMonth,
  YEAR: isSameYear,
};

export const isSamePeriod = (period, a, b) => SAME_PERIOD[period](a, b);
