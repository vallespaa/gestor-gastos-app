import { isSameDay, subHours } from 'date-fns';

// A mediodía: a medianoche hay zonas donde el cambio de hora se salta la hora.
const dayAt = (year, month, day) => new Date(year, month, day, 12);

// El primer día del mes de una fecha, para ir de mes en mes o de año en año.
export const startOfShownMonth = (date) =>
  dayAt(date.getFullYear(), date.getMonth(), 1);

// Las semanas de un mes, de lunes a domingo. Los huecos del principio y del
// final, que son de otro mes, van como null.
export const getMonthWeeks = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const daysBefore = (dayAt(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = dayAt(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((daysBefore + daysInMonth) / 7);

  return Array.from({ length: weekCount }, (_week, week) =>
    Array.from({ length: 7 }, (_day, weekday) => {
      const day = week * 7 + weekday - daysBefore + 1;
      return day >= 1 && day <= daysInMonth ? dayAt(year, month, day) : null;
    }),
  );
};

// La fecha con otro día y su misma hora. Si esa hora no existe ese día, queda
// una hora más tarde, o antes si más tarde ya es el día siguiente. El día que
// ya tenía la deja igual: calcularla otra vez la movería una hora si es la
// segunda de las que se repiten en octubre.
export const pickDay = (date, day) => {
  if (isSameDay(date, day)) return date;

  // Los tres a la vez: uno a uno, un 31 o un 29 de febrero saltaría de mes.
  const picked = new Date(date);
  picked.setFullYear(day.getFullYear(), day.getMonth(), day.getDate());

  // En Groenlandia el reloj se adelanta a las 23:00.
  return isSameDay(picked, day) ? picked : subHours(picked, 1);
};
