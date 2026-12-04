// @ts-check
import eslint from '@eslint/js';
import sheriff from '@sheriff-arch/eslint-plugin-sheriff';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import sourcePolicy from './architecture/source-policy.cjs';

const engineOnly = {
  paths: [{ name: 'libxml2-wasm', message: 'Use the engine module in src/engine.' }],
  patterns: [{ group: ['libxml2-wasm/*'], message: 'Use the engine module in src/engine.' }],
};

// Checks and the model run unchanged in Node, in the browser and in a Web Worker.
const impureGlobals = [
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
  'window',
  'globalThis',
  'self',
  'document',
  'navigator',
  'process',
  'require',
  'Buffer',
  'setTimeout',
  'setInterval',
  'crypto',
  'performance',
];

export default defineConfig([
  globalIgnores(['dist/', 'coverage/']),
  { linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' } },
  {
    files: ['architecture/**/*.cjs'],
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
    plugins: { '@sheriff-arch/sheriff': sheriff, architecture: sourcePolicy.plugin },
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
    extends: [eslint.configs.recommended, tseslint.configs.recommended, tseslint.configs.stylistic],
  },
  {
    // The engine module is the only module that uses the engine.
    files: ['src/**/*.ts'],
    ignores: ['src/engine/**'],
    rules: { 'no-restricted-imports': ['error', engineOnly] },
  },
  {
    files: ['src/check/**/*.ts', 'src/model/**/*.ts'],
    rules: { 'no-restricted-globals': ['error', ...impureGlobals] },
  },
  {
    // The tests in test/ are black-box tests of the package entry.
    files: ['test/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: engineOnly.paths,
          patterns: [
            ...engineOnly.patterns,
            {
              regex: '^\\.\\./src/(?!index$)',
              message:
                'Tests in test/ import only src/index.ts. Put a unit test next to its module.',
            },
          ],
        },
      ],
    },
  },
]);
