// @ts-check
import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist/', 'coverage/']),
  {
    files: ['**/*.ts'],
    extends: [eslint.configs.recommended, tseslint.configs.recommended, tseslint.configs.stylistic],
  },
  {
    // The engine facade in `src/engine.ts` is the only module that uses the engine.
    files: ['src/**/*.ts'],
    ignores: ['src/engine.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'libxml2-wasm', message: 'Use the engine facade in src/engine.ts.' }],
          patterns: [
            { group: ['libxml2-wasm/*'], message: 'Use the engine facade in src/engine.ts.' },
          ],
        },
      ],
    },
  },
]);
