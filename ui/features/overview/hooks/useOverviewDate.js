import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { addDays, startOfDay } from 'date-fns';
import { isSamePeriod } from '../../../../shared/utils/dateUtils';

// La fecha del resumen. Si está en el periodo de hoy, avanza sola cuando ese
// periodo termina; si se ha ido a otro con las flechas, se queda.
export const useOverviewDate = (period) => {
  // `today` es el último día que ha visto este resumen: dice si `selectedDate`
  // estaba en el periodo de hoy antes de que cambiara el día.
  const [{ selectedDate }, setDates] = useState(() => {
    const now = new Date();
    return { selectedDate: now, today: now };
  });

  const setSelectedDate = (update) =>
    setDates((prev) => ({ ...prev, selectedDate: update(prev.selectedDate) }));

  useFocusEffect(
    useCallback(() => {
      let timer;
      // También vuelve a programar la medianoche: con el móvil dormido, Android
      // para el reloj de los temporizadores y el anterior saltaría tarde.
      const checkToday = () => {
        clearTimeout(timer);
        const now = new Date();
        setDates((prev) => ({
          selectedDate: isSamePeriod(period, prev.selectedDate, prev.today)
            ? now
            : prev.selectedDate,
          today: now,
        }));
        timer = setTimeout(checkToday, startOfDay(addDays(now, 1)) - now);
      };

      checkToday();
      const subscription = AppState.addEventListener('change', checkToday);
      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [period]),
  );

  return [selectedDate, setSelectedDate];
};
