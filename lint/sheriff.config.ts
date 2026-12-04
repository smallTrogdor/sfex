import type { RuleMatcherFn, SheriffConfig } from '@sheriff-arch/sheriff-core';

/** A colocated test may read the fixtures and case tables that `test/index.ts` exports. */
const testData: RuleMatcherFn = ({ to, fromFilePath }) =>
  to === 'type:test-data' && fromFilePath.endsWith('.test.ts');

export const config: SheriffConfig = {
  entryFile: 'src/index.ts',
  autoTagging: false,
  enableBarrelLess: false,
  excludeRoot: false,
  // ADR 0002: the engine imports the XSD text with Vite's `?raw` suffix.
  ignoreFileExtensions: (defaults) => [...defaults, 'xsd?raw'],
  modules: {
    src: ['type:entry'],
    'src/shell': ['type:shell'],
    'src/check/<check>': ['type:check'],
    'src/engine': ['type:engine'],
    'src/model': ['type:model'],
    'src/util': ['type:util'],
    test: ['type:test-data'],
  },
  depRules: {
    root: [],
    'type:entry': ['type:shell'],
    'type:shell': ['type:check', 'type:engine', 'type:model', 'type:util', testData],
    'type:check': ['type:model', 'type:util', testData],
    'type:engine': ['type:model', 'type:util', testData],
    'type:model': ['type:model', testData],
    'type:util': ['type:util', testData],
    'type:test-data': ['type:entry', 'type:test-data'],
  },
};
