import { Picker } from '@react-native-picker/picker';
import { Children } from 'react';
import { StyleSheet, View } from 'react-native';
import { act, create } from 'react-test-renderer';
import { ThemeContext } from '../shared/context/ThemeContext';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import AccountPicker from '../ui/components/AccountPicker';
import CategoryPicker from '../ui/components/CategoryPicker';
import CategorySummary from '../ui/features/overview/components/CategorySummary';

// What native code paints, so it only gets the colors it is told.
jest.mock('react-native-pie-chart', () => 'PieChart');
jest.mock('../shared/context/CategoriesContext', () => ({
  useCategories: () => ({
    getCategoryById: (id) => ({ name: id, color: `#${id}` }),
  }),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let renderer;
const show = (colors, element) =>
  act(async () => {
    renderer = create(
      <ThemeContext.Provider value={colors}>{element}</ThemeContext.Provider>,
    );
  });
afterEach(() => act(async () => renderer.unmount()));

const list = [{ id: '1', name: 'Uno' }];
const PICKERS = [
  ['accounts', <AccountPicker key="a" accounts={list} />],
  ['categories', <CategoryPicker key="c" categories={list} />],
];
const THEMES = [
  ['light', LIGHT_COLORS],
  ['dark', DARK_COLORS],
];

// Without them, the open list has the colors of the phone and not of the app.
describe.each(PICKERS)('the list of %s', (_, picker) => {
  it.each(THEMES)('says the colors of every option in %s', async (__, C) => {
    await show(C, picker);
    const { children } = renderer.root.findByType(Picker).props;
    const options = Children.toArray(children);
    expect(options).toHaveLength(2);
    for (const { props } of options) {
      expect(StyleSheet.flatten(props.style)).toEqual({
        color: C.plainText,
        backgroundColor: C.surface,
      });
    }
  });

  it.each(THEMES)('says those of its text and arrow in %s', async (__, C) => {
    await show(C, picker);
    const { style, dropdownIconColor } = renderer.root.findByType(Picker).props;
    expect(StyleSheet.flatten(style).color).toBe(C.inputText);
    expect(dropdownIconColor).toBe(C.pickerArrow);
  });
});

describe('the chart', () => {
  const showChart = async (colors) => {
    const date = new Date(2026, 11, 15, 12);
    const spent = (category) => ({
      type: 'GASTOS',
      amount: 5,
      category,
      date: date.toISOString(),
    });
    await show(
      colors,
      <CategorySummary
        transactions={[spent('111111'), spent('222222')]}
        tab="GASTOS"
        period="MONTH"
        selectedDate={date}
      />,
    );
    return renderer.root.findByType('PieChart');
  };
  const disc = (color) =>
    renderer.root
      .findAllByType(View)
      .filter(
        ({ props }) =>
          StyleSheet.flatten(props.style)?.backgroundColor === color,
      )
      .filter((view) => view.findAllByType('PieChart').length > 0);

  it('has in dark a disc behind that shows around and between', async () => {
    const chart = await showChart(DARK_COLORS);
    const [behind, ...more] = disc(DARK_COLORS.categoryBorder);
    expect(more).toEqual([]);
    const { padding, borderRadius } = StyleSheet.flatten(behind.props.style);
    expect(padding).toBeGreaterThan(0);
    // Round, and as big as the chart with its border
    expect(borderRadius * 2).toBe(chart.props.widthAndHeight + padding * 2);
    expect(chart.props.padAngle).toBeGreaterThan(0);
  });

  it('has neither in light', async () => {
    const chart = await showChart(LIGHT_COLORS);
    expect(disc(DARK_COLORS.categoryBorder)).toEqual([]);
    expect(chart.props.padAngle).toBeUndefined();
  });
});
