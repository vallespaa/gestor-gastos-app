import expoConfig from 'eslint-config-expo/flat.js';
import prettierPlugin from 'eslint-plugin-prettier';
import globals from 'globals';

const ICONS = '/^(Ionicons|MaterialIcons)$/';
// Entre comillas o en una plantilla
const NAME = '/^(?!transparent$)[a-z]+$/i';
const COLOR_NAME = `:matches(Literal[value=${NAME}], TemplateLiteral[expressions.length=0]:has(> TemplateElement[value.raw=${NAME}]))`;
// Un color puede ir solo o dentro de hasta tres condiciones: `a ? 'white' : b`
const CHOICE = ':matches(ConditionalExpression, LogicalExpression) > ';
const COLOR_PLACES = [
  'Property[key.name=/color$/i]',
  'JSXAttribute[name.name=/color$/i]',
  'JSXAttribute[name.name=/color$/i] > JSXExpressionContainer',
];

const colorRules = [
  {
    selector:
      'Literal[value=/^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|(rgb|hsl)a?\\()/i]',
    message: 'Usa un color de shared/styles/global.js.',
  },
  {
    selector: 'TemplateElement[value.raw=/(rgb|hsl)a?\\(/i]',
    message: 'Usa un color de shared/styles/global.js.',
  },
  {
    // Solo al principio y entero: `Nota #123456: ${x}` no es un color
    selector:
      'TemplateElement:first-child[value.raw=/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i]',
    message: 'Usa un color de shared/styles/global.js.',
  },
  ...COLOR_PLACES.flatMap((place) =>
    [0, 1, 2, 3].map(
      (depth) => `${place} > ${CHOICE.repeat(depth)}${COLOR_NAME}`,
    ),
  ).map((selector) => ({
    selector,
    message: 'Usa un color de shared/styles/global.js.',
  })),
  {
    selector: `JSXOpeningElement[name.name=${ICONS}]:not(:has(> JSXAttribute[name.name='color']))`,
    message: 'Di el color del icono: sin él sale negro en todos los temas.',
  },
];

const NATIVE_TEXTS = {
  name: 'react-native',
  importNames: ['Text', 'TextInput'],
  message: 'Usa ui/components/ThemedText o ThemedTextInput: ya llevan color.',
};
const NATIVE_MODAL = {
  name: 'react-native',
  importNames: ['Modal'],
  message:
    'Usa ui/components/AppModal: deja libres las barras y el sitio del teclado.',
};
const PALETTES = {
  group: ['**/styles/global'],
  importNames: ['LIGHT_COLORS', 'DARK_COLORS'],
  message: 'Usa createThemedStyles o useColors: siguen al tema.',
};

export default [
  {
    ignores: [
      'dist/*',
      'node_modules/*',
      'android/*',
      'ios/*',
      '.claude/worktrees/*',
    ],
  },
  ...expoConfig,
  // Reglas nuevas de react-hooks 7, para React Compiler, que no se usa. Se quejan
  // de código que funciona; las demás siguen puestas.
  {
    rules: {
      'react-hooks/globals': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    files: ['__tests__/**', 'jest.setup.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
  // Los colores salen del tema: escritos a mano no cambiarían con él.
  {
    files: ['App.js', 'app/**', 'shared/**', 'ui/**'],
    ignores: ['shared/styles/global.js', 'shared/constants/constants.js'],
    rules: { 'no-restricted-syntax': ['error', ...colorRules] },
  },
  {
    files: ['App.js', 'ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NATIVE_TEXTS, NATIVE_MODAL], patterns: [PALETTES] },
      ],
    },
  },
  // Los que envuelven a los de React Native
  {
    files: ['ui/components/ThemedText.js', 'ui/components/ThemedTextInput.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NATIVE_MODAL], patterns: [PALETTES] },
      ],
    },
  },
  {
    files: ['ui/components/AppModal.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [NATIVE_TEXTS], patterns: [PALETTES] },
      ],
    },
  },
  {
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'prettier/prettier': [
        'error',
        {
          singleQuote: true,
          trailingComma: 'all',
          tabWidth: 2,
          semi: true,
          printWidth: 80,
          bracketSpacing: true,
          arrowParens: 'always',
          endOfLine: 'auto',
        },
      ],
    },
  },
];
