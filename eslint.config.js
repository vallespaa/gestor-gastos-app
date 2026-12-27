import expoConfig from 'eslint-config-expo/flat.js';
import prettierPlugin from 'eslint-plugin-prettier';
import globals from 'globals';

const ICONS = '/^(Ionicons|MaterialIcons)$/';
// Un color puede ir solo o dentro de una condición: `a ? 'white' : b`
const COLOR_NAME = `Literal[value=/^(?!transparent$)[a-z]+$/i]`;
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
  ...COLOR_PLACES.flatMap((place) => [
    `${place} > ${COLOR_NAME}`,
    `${place} > :matches(ConditionalExpression, LogicalExpression) > ${COLOR_NAME}`,
  ]).map((selector) => ({
    selector,
    message: 'Usa un color de shared/styles/global.js.',
  })),
  {
    selector: `JSXOpeningElement[name.name=${ICONS}]:not(:has(> JSXAttribute[name.name='color']))`,
    message: 'Di el color del icono: sin él sale negro en todos los temas.',
  },
];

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
    ignores: [
      'ui/components/ThemedText.js',
      'ui/components/ThemedTextInput.js',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message:
                'Usa ui/components/ThemedText o ThemedTextInput: ya llevan color.',
            },
          ],
        },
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
