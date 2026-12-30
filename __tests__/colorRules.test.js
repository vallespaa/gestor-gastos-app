import { spawnSync } from 'child_process';
import { readdirSync, readFileSync } from 'fs';
import { LIGHT_COLORS } from '../shared/styles/global';

// The rules that npm run check applies to that file, as messages by line.
const lint = (file, lines) => {
  const { stdout } = spawnSync(
    'node',
    ['node_modules/eslint/bin/eslint.js', '--stdin', '--format', 'json']
      .concat('--stdin-filename', file)
      .concat('--rule', 'prettier/prettier: off'),
    { input: lines.join('\n'), encoding: 'utf8' },
  );
  const [{ messages }] = JSON.parse(stdout);
  return lines.filter((_, i) =>
    messages.some(
      ({ line, ruleId }) =>
        line === i + 1 && ruleId?.startsWith('no-restricted-'),
    ),
  );
};

const BAD = [
  "import { View, Text } from 'react-native';",
  "import { TextInput } from 'react-native';",
  "import { Modal } from 'react-native';",
  "export const a = { borderTopWidth: 1, value: '#fff' };",
  "export const b = { value: '#1A1A1A' };",
  "export const c = { value: 'rgba(0,0,0,0.4)' };",
  "export const d = { value: 'hsl(220, 13%, 95%)' };",
  'export const e = (x) => ({ value: `rgba(0,0,0,${x})` });',
  'export const m = { value: `#fff` };',
  'export const n = (alpha) => ({ value: `#1A1A1A${alpha}` });',
  "export const f = { backgroundColor: 'white' };",
  "export const g = (x) => ({ color: x ? 'black' : x });",
  "export const h = (x) => ({ color: x ?? 'black' });",
  'export const i = <Ionicons name="add" color="white" />;',
  'export const j = (x) => <Ionicons name="add" color={x ? x : \'white\'} />;',
  'export const k = <Ionicons name="add" size={24} />;',
  'export const l = <MaterialIcons name="add" size={24} />;',
  // Palettes, and names inside several conditions or in a template
  "import { LIGHT_COLORS } from '../../shared/styles/global';",
  "import { SPACING, DARK_COLORS } from '../../../shared/styles/global';",
  "export const o = (a, b) => ({ color: a ? b : b ? 'white' : a });",
  "export const p = (a, b) => ({ color: a ? (b ? (a ?? 'red') : a) : b });",
  'export const q = { color: `white` };',
  'export const r = (a) => <Ionicons name="add" color={a ? a : `white`} />;',
];

const GOOD = [
  "import { View, Pressable } from 'react-native';",
  "import Text from './ThemedText';",
  "export const a = { color: COLORS.text, title: 'white' };",
  "export const b = { backgroundColor: 'transparent' };",
  "export const c = <Ionicons name={'add'} color={COLORS.text} />;",
  "export const d = (x) => ({ color: x === 'GASTOS' ? COLORS.error : x });",
  "export const e = 'Nota #74';",
  'export const f = (x) => `Nota #123456: ${x}`;',
  'export const g = (x) => `${x} #123`;',
  "import { SPACING } from '../../shared/styles/global';",
  'export const h = { backgroundColor: `transparent` };',
  "export const i = (x, a) => ({ color: a ? a : x === 'GASTOS' ? a : x });",
];

it('rejects loose colors, texts and icons without one, and loose windows', () => {
  expect(lint('ui/components/Example.js', BAD)).toEqual(BAD);
});

it('accepts the colors of the theme', () => {
  expect(lint('ui/components/Example.js', GOOD)).toEqual([]);
});

it('every color that the screens ask for exists', () => {
  const files = readdirSync('ui', { recursive: true })
    .filter((file) => file.endsWith('.js'))
    .map((file) => `ui/${file}`);
  const asked = [...files, 'shared/styles/category.js']
    .flatMap((file) => [
      ...readFileSync(file, 'utf8').matchAll(/\bCOLORS\.(\w+)/g),
    ])
    .map(([, name]) => name);
  const missing = asked.filter((name) => !(name in LIGHT_COLORS));

  expect(asked.length).toBeGreaterThan(100);
  expect(missing).toEqual([]);
  // Nor is any left without use.
  expect(Object.keys(LIGHT_COLORS).filter((c) => !asked.includes(c))).toEqual(
    [],
  );
});
