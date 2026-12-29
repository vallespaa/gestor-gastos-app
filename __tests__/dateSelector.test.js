import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { act, create } from 'react-test-renderer';
import DateSelector from '../ui/components/DateSelector';
import { LIGHT_COLORS } from '../shared/styles/global';
import { PressableType } from './helpers/pressable';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const NOW = new Date(2026, 11, 26, 18, 30);
const DATE = new Date(2026, 11, 9, 9, 8, 7, 6);

let renderer;
let chosen;

function Host() {
  const [date, setDate] = useState(DATE);
  chosen = { date, setDate };
  return <DateSelector date={date} setDate={setDate} />;
}

const buttons = () => renderer.root.findAllByType(PressableType);
const button = (label) =>
  buttons().find(
    (candidate) =>
      (candidate.props.accessibilityLabel ??
        candidate.findByType(Text).props.children) === label,
  );
const press = (label) => act(async () => button(label).props.onPress());
const open = () =>
  act(async () =>
    buttons()
      .find(({ props }) => props.accessibilityLabel?.startsWith('Fecha: '))
      .props.onPress(),
  );
const modal = () => renderer.root.findByType(Modal);
const isOpen = () => modal().props.visible;
const texts = () => modal().findAllByType(Text);
const shows = (...titles) => {
  const all = texts().map(({ props }) => props.children);
  return titles.every((title) => all.includes(title));
};
const days = () =>
  modal()
    .findAllByType(PressableType)
    .filter(({ props }) => / de \d{4}$/.test(props.accessibilityLabel));
const dayStyle = (label) =>
  StyleSheet.flatten(button(label).findByType(Text).props.style);
// The circle behind the number: white text needs it.
const dayBackground = (label) =>
  button(label)
    .findAllByType(View)
    .map(({ props }) => StyleSheet.flatten(props.style)?.backgroundColor)
    .find(Boolean);

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await act(async () => {
    renderer = create(<Host />);
  });
});
afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.useRealTimers();
});

it('opens on the month of the date, in Spanish and from Monday', async () => {
  expect(isOpen()).toBe(false);
  await open();
  expect(isOpen()).toBe(true);
  expect(shows('2026', 'Diciembre')).toBe(true);
  expect(
    texts()
      .map(({ props }) => props.children)
      .filter((text) => /^[LMXJVSD]$/.test(text))
      .join(''),
  ).toBe('LMXJVSD');
  expect(days()).toHaveLength(31);
  expect(button('viernes, 26 de diciembre de 2026')).toBeUndefined();
  expect(button('sábado, 26 de diciembre de 2026')).toBeDefined();
});

it('says and marks the chosen day, and marks today in another way', async () => {
  await open();
  const selected = days().filter(({ props }) => props['aria-selected']);
  expect(selected.map(({ props }) => props.accessibilityLabel)).toEqual([
    'miércoles, 9 de diciembre de 2026',
  ]);

  const today = dayStyle('sábado, 26 de diciembre de 2026');
  expect(today.textDecorationLine).toBe('underline');
  expect(today.fontWeight).toBe('bold');
  const chosenDay = dayStyle('miércoles, 9 de diciembre de 2026');
  expect(chosenDay.textDecorationLine).toBeUndefined();
  expect(chosenDay.color).toBe(LIGHT_COLORS.onFill);
  expect(dayBackground('miércoles, 9 de diciembre de 2026')).toBe(
    LIGHT_COLORS.primary,
  );
  expect(dayBackground('sábado, 26 de diciembre de 2026')).toBeUndefined();

  await press('sábado, 26 de diciembre de 2026');
  await open();
  const both = dayStyle('sábado, 26 de diciembre de 2026');
  expect(both.textDecorationLine).toBe('underline');
  expect(both.color).toBe(chosenDay.color);
  expect(dayBackground('sábado, 26 de diciembre de 2026')).toBe(
    LIGHT_COLORS.primary,
  );
});

it('choosing a day closes it and keeps the time', async () => {
  await open();
  await press('jueves, 31 de diciembre de 2026');
  expect(isOpen()).toBe(false);
  expect(chosen.date).toEqual(new Date(2026, 11, 31, 9, 8, 7, 6));
});

it('goes to other months and years, past and future', async () => {
  await open();
  await press('Mes siguiente');
  expect(shows('2027', 'Enero')).toBe(true);
  await press('Año siguiente');
  expect(shows('2028', 'Enero')).toBe(true);
  await press('Mes siguiente');
  await press('martes, 29 de febrero de 2028');
  expect(chosen.date).toEqual(new Date(2028, 1, 29, 9, 8, 7, 6));

  await open();
  await press('Año anterior');
  expect(shows('2027', 'Febrero')).toBe(true);
  expect(days()).toHaveLength(28);
  await press('Mes anterior');
  await press('Mes anterior');
  expect(shows('2026', 'Diciembre')).toBe(true);
});

it.each([
  ['back', () => act(async () => modal().props.onRequestClose())],
  ['a touch outside', () => press('Cerrar calendario')],
])('%s closes it without changing the date', async (_name, close) => {
  await open();
  await press('Mes anterior');
  await close();
  expect(isOpen()).toBe(false);
  expect(chosen.date).toBe(DATE);

  // It forgets the month it was showing.
  await open();
  expect(shows('2026', 'Diciembre')).toBe(true);
});

it('opens on the month of the new date if it changes', async () => {
  await open();
  await press('Mes anterior');
  await press('Cerrar calendario');
  await act(async () => chosen.setDate(new Date(2024, 1, 29, 23, 59)));
  await open();
  expect(shows('2024', 'Febrero')).toBe(true);
});

it('marks the new today if the app was open overnight', async () => {
  await open();
  await press('Cerrar calendario');
  jest.setSystemTime(new Date(2026, 11, 27, 0, 5));
  await open();
  expect(dayStyle('domingo, 27 de diciembre de 2026').textDecorationLine).toBe(
    'underline',
  );
  expect(
    dayStyle('sábado, 26 de diciembre de 2026').textDecorationLine,
  ).toBeUndefined();
});

describe('«Hoy»', () => {
  it('chooses today, keeps the time and closes the calendar', async () => {
    await open();
    await press('Año anterior');
    await press('Hoy');
    expect(isOpen()).toBe(false);
    expect(chosen.date).toEqual(new Date(2026, 11, 26, 9, 8, 7, 6));
  });

  it('only closes if the date was already of today', async () => {
    const today = new Date(2026, 11, 26, 9, 8, 7, 6);
    await act(async () => chosen.setDate(today));
    await open();
    await press('Hoy');
    expect(isOpen()).toBe(false);
    expect(chosen.date).toBe(today);
  });

  it('is the day it is pressed, even if midnight passed since', async () => {
    await open();
    jest.setSystemTime(new Date(2026, 11, 27, 0, 5));
    await press('Hoy');
    expect(chosen.date).toEqual(new Date(2026, 11, 27, 9, 8, 7, 6));
  });
});
