import { CATEGORY_COLORS } from '../shared/constants/constants';
import {
  getCategoryBorder,
  getOnCategoryColor,
} from '../shared/styles/category';
import { DARK_COLORS, LIGHT_COLORS } from '../shared/styles/global';
import { getContrast } from '../shared/utils/contrast';

const BACKGROUNDS = ['background', 'surface', 'card'];
const on = (names, backgrounds) =>
  names.flatMap((name) => backgrounds.map((back) => [name, back]));

// Every pair that the screens show, by name.
const TEXTS = [
  ...on(
    ['text', 'plainText', 'textMuted', 'accent', 'success', 'error'],
    BACKGROUNDS,
  ),
  ...on(['text', 'textMuted'], ['keypad']),
  ...on(['warning'], ['background']),
  ...on(['inputText', 'placeholder'], ['background', 'surface']),
  ...on(['onFill'], ['primary', 'danger', 'neutral']),
];
const ICONS_AND_FIELD_BORDERS = [
  ...on(['text', 'textMuted', 'accent'], BACKGROUNDS),
  ...on(['border', 'borderStrong'], ['background', 'surface']),
  ...on(['pickerArrow'], ['surface']),
  ...on(['onFill'], ['primary', 'deleteButton', 'neutral']),
  ...on(['onCategory'], ['neutral']),
];

// 'rgba(0,0,0,0.87)' as it is seen over a color
const seenOver = (color, back) => {
  const alpha = /^rgba\(0,0,0,(.+)\)$/.exec(color)?.[1];
  if (!alpha) return color;
  const parts = [1, 3, 5].map((i) => parseInt(back.slice(i, i + 2), 16));
  const mixed = parts.map((part) => Math.round(part * (1 - alpha)));
  return `#${mixed.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
};
const tooLow = (COLORS, pairs, min) =>
  pairs
    .filter(([name, back]) => {
      const contrast = getContrast(
        seenOver(COLORS[name], COLORS[back]),
        COLORS[back],
      );
      if (contrast === null) throw new Error(`Cannot read ${name} or ${back}`);
      return contrast < min;
    })
    .map((pair) => pair.join(' on '));

it('measures the contrast as the WCAG does', () => {
  expect(getContrast('#000000', '#FFFFFF')).toBeCloseTo(21);
  expect(getContrast('#FFFFFF', '#FFFFFF')).toBe(1);
  expect(getContrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  expect(getContrast('hsl(0, 100%, 50%)', '#FF0000')).toBeCloseTo(1);
  expect(getContrast('hsl(210, 70%, 50%)', '#2680D9')).toBeCloseTo(1, 1);
  expect(getContrast('red', '#FFFFFF')).toBeNull();
});

it('both themes have the same names', () => {
  expect(Object.keys(DARK_COLORS)).toEqual(Object.keys(LIGHT_COLORS));
});

it('everything can be read in the dark theme', () => {
  expect(tooLow(DARK_COLORS, TEXTS, 4.5)).toEqual([]);
  expect(tooLow(DARK_COLORS, ICONS_AND_FIELD_BORDERS, 3)).toEqual([]);
});

// Issue #74 leaves the light theme as it was. Only these may be low.
it('the light theme has no more exceptions than it had', () => {
  expect(tooLow(LIGHT_COLORS, TEXTS, 4.5)).toEqual([
    'textMuted on card',
    'accent on background',
    'accent on surface',
    'accent on card',
    'success on background',
    'success on surface',
    'success on card',
    'error on card',
    'textMuted on keypad',
    'onFill on primary',
  ]);
  expect(tooLow(LIGHT_COLORS, ICONS_AND_FIELD_BORDERS, 3)).toEqual([
    'accent on card',
    'border on background',
    'border on surface',
  ]);
});

it('what opens over a screen is lighter than it in the dark theme', () => {
  const { background, surface, card } = DARK_COLORS;
  const fromBlack = [background, surface, card].map((color) =>
    getContrast('#000000', color),
  );
  expect(fromBlack[0]).toBeGreaterThan(1);
  expect(fromBlack).toEqual([...fromBlack].sort((a, b) => a - b));
});

describe('on the colors of the categories', () => {
  const contrasts = (COLORS) =>
    CATEGORY_COLORS.map((color) =>
      getContrast(getOnCategoryColor(COLORS, color), color),
    );
  // Orange, yellow, three greens and cyan
  const BRIGHT = CATEGORY_COLORS.slice(1, 7);

  it('the icons of all twelve can be told in the dark theme', () => {
    expect(CATEGORY_COLORS).toHaveLength(12);
    expect(Math.min(...contrasts(DARK_COLORS))).toBeGreaterThanOrEqual(3);
    // White whenever it is enough, as in the light theme
    CATEGORY_COLORS.forEach((color) =>
      expect(getOnCategoryColor(DARK_COLORS, color)).toBe(
        BRIGHT.includes(color)
          ? DARK_COLORS.onBrightCategory
          : DARK_COLORS.onCategory,
      ),
    );
    expect(getOnCategoryColor(DARK_COLORS, DARK_COLORS.neutral)).toBe(
      DARK_COLORS.onCategory,
    );
  });

  it('in the light theme they stay white, though six are low', () => {
    CATEGORY_COLORS.forEach((color) =>
      expect(getOnCategoryColor(LIGHT_COLORS, color)).toBe('#FFFFFF'),
    );
    const low = contrasts(LIGHT_COLORS).flatMap((contrast, i) =>
      contrast < 3 ? [CATEGORY_COLORS[i]] : [],
    );
    expect(low).toEqual(BRIGHT);
  });

  it('an old color written in another way keeps the white icon', () => {
    expect(getOnCategoryColor(DARK_COLORS, 'tomato')).toBe('#FFFFFF');
    expect(getOnCategoryColor(DARK_COLORS, undefined)).toBe('#FFFFFF');
  });

  it('only the dark theme has a border, which is seen on any background', () => {
    expect(getCategoryBorder(LIGHT_COLORS)).toBeNull();
    const { borderColor } = getCategoryBorder(DARK_COLORS);
    for (const back of [...BACKGROUNDS, 'barTrack']) {
      expect(getContrast(borderColor, DARK_COLORS[back])).toBeGreaterThan(3);
    }
  });
});
