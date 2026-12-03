// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const sheriff = require('@sheriff-arch/eslint-plugin-sheriff').default;
const architecture = require('./architecture/source-policy.cjs').plugin;

const ioGlobals = [
  'fetch',
  'XMLHttpRequest',
  'FileReader',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'Worker',
  'SharedWorker',
  'WebSocket',
  'EventSource',
  'showOpenFilePicker',
  'showSaveFilePicker',
  'showDirectoryPicker',
];

module.exports = defineConfig([
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  {
    files: ['architecture/**/*.cjs', 'eslint.config.js'],
    extends: [eslint.configs.recommended],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        require: 'readonly',
        module: 'readonly',
        __dirname: 'readonly',
        process: 'readonly',
      },
    },
  },
  {
    files: ['src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'],
    plugins: { '@sheriff-arch/sheriff': sheriff, architecture },
    rules: {
      '@sheriff-arch/sheriff/dependency-rule': 'error',
      '@sheriff-arch/sheriff/encapsulation': 'error',
      'architecture/source-policy': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
    },
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'app',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'app',
          style: 'kebab-case',
        },
      ],
    },
  },
  {
    files: ['src/app/workspace/domain/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...ioGlobals,
        'window',
        'globalThis',
        'self',
        'document',
        'navigator',
        'File',
        'Blob',
        'URL',
        'URLSearchParams',
        'location',
        'history',
        'alert',
        'confirm',
        'prompt',
        'setTimeout',
        'setInterval',
        'requestAnimationFrame',
        'crypto',
        'performance',
      ],
    },
  },
  {
    files: ['src/app/**/ui/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...ioGlobals],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@angular/core',
              importNames: ['resource'],
              message: 'Data loading belongs outside presentation UI.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {},
  },
]);
