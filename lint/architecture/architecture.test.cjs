const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { classify, plugin } = require('./source-policy.cjs');

const lintPackage = path.resolve(__dirname, '..');
const policyRule = 'architecture/source-policy';
const sheriffRule = '@sheriff-arch/sheriff/dependency-rule';
const encapsulationRule = '@sheriff-arch/sheriff/encapsulation';

function moduleFiles(directory) {
  return {
    [`${directory}/index.ts`]: "export { token } from './value';\n",
    [`${directory}/value.ts`]: 'export const token = 1;\n',
  };
}

function lint(files, inspect) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sfex-lint-architecture-')));
  try {
    const fixture = {
      'src/index.ts': 'export {};\n',
      'tsconfig.json': JSON.stringify({
        compilerOptions: { module: 'preserve', moduleResolution: 'bundler', target: 'ES2022' },
      }),
      'sheriff.config.ts': fs.readFileSync(path.join(lintPackage, 'sheriff.config.ts'), 'utf8'),
      ...files,
    };
    for (const [file, contents] of Object.entries(fixture)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), contents);
    }
    fs.symlinkSync(path.join(lintPackage, 'node_modules'), path.join(root, 'node_modules'), 'dir');
    const result = spawnSync(
      process.execPath,
      [
        path.join(lintPackage, 'node_modules/eslint/bin/eslint.js'),
        '--config',
        path.join(lintPackage, 'eslint.config.js'),
        '--format',
        'json',
        '--no-error-on-unmatched-pattern',
        'src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
        'test/**/*.ts',
      ],
      { cwd: root, encoding: 'utf8', timeout: 30_000 },
    );
    assert.ok(result.status === 0 || result.status === 1, result.stderr || result.error?.message);
    const reports = JSON.parse(result.stdout);
    const messages = (file) =>
      reports.find((report) => report.filePath === path.join(root, file))?.messages ?? [];
    inspect(messages, reports, root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function expectClean(files) {
  lint(files, (_, reports) =>
    assert.ok(
      reports.every((report) => report.messages.length === 0),
      JSON.stringify(
        reports.filter((report) => report.messages.length > 0),
        null,
        2,
      ),
    ),
  );
}

function expectViolation(files, file, rule, fragment) {
  lint(files, (messages) => {
    assert.ok(
      messages(file).some(
        (message) => message.ruleId === rule && (!fragment || message.message.includes(fragment)),
      ),
      JSON.stringify(messages(file), null, 2),
    );
  });
}

const areas = {
  shell: 'src/shell',
  check: 'src/check/target',
  engine: 'src/engine',
  model: 'src/model',
  util: 'src/util',
};
const allowed = {
  shell: ['check', 'engine', 'model', 'util'],
  check: ['model', 'util'],
  engine: ['model', 'util'],
  model: ['model'],
  util: ['util'],
};

for (const [type, source] of Object.entries(areas)) {
  test(`Sheriff enforces the ${type} dependency row`, () => {
    const from = type === 'check' ? 'src/check/source' : source;
    const files = Object.assign({}, ...Object.values(areas).map(moduleFiles), moduleFiles(from));
    for (const [targetType, target] of Object.entries(areas)) {
      const specifier = from === target ? './value' : path.posix.relative(from, target);
      files[`${from}/to-${targetType}.ts`] =
        `export { token } from '${specifier.startsWith('.') ? specifier : `./${specifier}`}';\n`;
    }
    lint(files, (messages) => {
      for (const [targetType, target] of Object.entries(areas)) {
        const errors = messages(`${from}/to-${targetType}.ts`);
        const permitted = from === target || allowed[type].includes(targetType);
        assert.equal(
          errors.some((error) => error.ruleId === sheriffRule),
          !permitted,
          `${type} → ${targetType}: ${JSON.stringify(errors)}`,
        );
        if (permitted) assert.deepEqual(errors, [], `${type} → ${targetType}`);
      }
    });
  });
}

const check = 'src/check/accepted-root';
const sibling = 'src/check/schema-validation';

test('the package entry may re-export the shell', () => {
  expectClean({
    ...moduleFiles(areas.shell),
    'src/index.ts': "export { token } from './shell';\n",
  });
});

for (const target of ['engine', 'model', 'check']) {
  test(`the package entry cannot bypass the shell to reach the ${target} module`, () => {
    const directory = target === 'check' ? check : areas[target];
    expectViolation(
      {
        ...moduleFiles(directory),
        'src/index.ts': `export { token } from './${path.posix.relative('src', directory)}';\n`,
      },
      'src/index.ts',
      sheriffRule,
    );
  });
}

test('the shell reaches a check through its public API', () => {
  expectClean({
    ...moduleFiles(areas.shell),
    ...moduleFiles(check),
    'src/shell/run.ts': "export { token } from '../check/accepted-root';\n",
  });
});

for (const [label, statement] of [
  ['relative deep import', "export { token } from '../check/accepted-root/value';"],
  ['type-only deep import', "export type { token } from '../check/accepted-root/value';"],
  [
    'import-type deep import',
    "export type Token = typeof import('../check/accepted-root/value').token;",
  ],
  ['lazy deep import', "export const load = () => import('../check/accepted-root/value');"],
]) {
  test(`rejects ${label}, even when the symbol is publicly exported`, () => {
    expectViolation(
      {
        ...moduleFiles(areas.shell),
        ...moduleFiles(check),
        'src/shell/run.ts': `${statement}\n`,
      },
      'src/shell/run.ts',
      policyRule,
      'deep implementation',
    );
  });
}

for (const [label, statement] of [
  ['import', "export { token } from '../schema-validation';"],
  ['type-only import', "export type { token } from '../schema-validation';"],
  ['import-type', "export type Token = typeof import('../schema-validation').token;"],
  ['lazy import', "export const load = () => import('../schema-validation');"],
]) {
  test(`a check cannot reach a sibling check by an ${label}`, () => {
    expectViolation(
      { ...moduleFiles(check), ...moduleFiles(sibling), [`${check}/source.ts`]: `${statement}\n` },
      `${check}/source.ts`,
      label === 'import-type' ? policyRule : sheriffRule,
    );
  });
}

test('a model re-export cannot smuggle a check into another check', () => {
  expectViolation(
    {
      ...moduleFiles(check),
      ...moduleFiles(areas.model),
      'src/model/source.ts': "export { token } from '../check/accepted-root';\n",
    },
    'src/model/source.ts',
    sheriffRule,
  );
});

test('a check cannot import the engine library', () => {
  expectViolation(
    {
      ...moduleFiles(check),
      [`${check}/source.ts`]: "export { XmlDocument } from 'libxml2-wasm';\n",
    },
    `${check}/source.ts`,
    'no-restricted-imports',
  );
});

test('the engine module may import the engine library', () => {
  expectClean({
    ...moduleFiles(areas.engine),
    'src/engine/source.ts': "export { XmlDocument } from 'libxml2-wasm';\n",
  });
});

for (const type of ['check', 'model']) {
  const directory = type === 'check' ? check : areas.model;

  test(`the ${type} module cannot import a package outside its tests`, () => {
    expectViolation(
      {
        ...moduleFiles(directory),
        [`${directory}/source.ts`]: "export { expect } from 'vitest';\n",
      },
      `${directory}/source.ts`,
      policyRule,
      'is pure',
    );
  });

  for (const global of ['fetch', 'process', 'setTimeout']) {
    test(`the ${type} module cannot use the global ${global}`, () => {
      expectViolation(
        {
          ...moduleFiles(directory),
          [`${directory}/source.ts`]: `export const effect = () => ${global};\n`,
        },
        `${directory}/source.ts`,
        'no-restricted-globals',
      );
    });
  }

  test(`a test in the ${type} module may import the test runner`, () => {
    expectClean({
      ...moduleFiles(directory),
      [`${directory}/value.test.ts`]:
        "import { expect, test } from 'vitest';\nimport { token } from './value';\ntest('token', () => expect(token).toBe(1));\n",
    });
  });
}

test('only the engine module may import the XSD text', () => {
  const xsdImport =
    "import xsdText from '../../SFERA_v4.00.xsd?raw';\nexport const text = xsdText;\n";
  lint(
    {
      ...moduleFiles(areas.engine),
      ...moduleFiles(areas.shell),
      'src/engine/xsd.ts': xsdImport,
      'src/shell/xsd.ts': xsdImport,
    },
    (messages) => {
      assert.deepEqual(messages('src/engine/xsd.ts'), []);
      assert.ok(
        messages('src/shell/xsd.ts').some(
          (message) => message.ruleId === policyRule && message.message.includes('XSD text'),
        ),
        JSON.stringify(messages('src/shell/xsd.ts')),
      );
    },
  );
});

const testData = {
  'test/index.ts': "export { fixture } from './fixtures';\n",
  'test/fixtures.ts': 'export const fixture = 1;\n',
};

test('a colocated test may import the test data through test/index.ts', () => {
  expectClean({
    ...moduleFiles(areas.engine),
    ...testData,
    'src/engine/value.test.ts': "export { fixture } from '../../test';\n",
  });
});

test('a colocated test cannot import test data past test/index.ts', () => {
  expectViolation(
    {
      ...moduleFiles(areas.engine),
      ...testData,
      'src/engine/value.test.ts': "export { fixture } from '../../test/fixtures';\n",
    },
    'src/engine/value.test.ts',
    encapsulationRule,
  );
});

test('lint source that is not a test cannot import test data', () => {
  lint(
    {
      ...moduleFiles(areas.engine),
      ...testData,
      'src/engine/source.ts': "export { fixture } from '../../test';\n",
    },
    (messages) => {
      const errors = messages('src/engine/source.ts');
      assert.ok(
        errors.some((error) => error.ruleId === sheriffRule),
        JSON.stringify(errors),
      );
      assert.ok(
        errors.some((error) => error.ruleId === policyRule && error.message.includes('colocated')),
        JSON.stringify(errors),
      );
    },
  );
});

test('a black-box test may import the package entry', () => {
  expectClean({
    'test/entry.test.ts': "export * from '../src/index';\n",
  });
});

for (const target of ['../src/engine', '../src/shell/lint', '../src/check/accepted-root']) {
  test(`a black-box test cannot import ${target}`, () => {
    expectViolation(
      { 'test/entry.test.ts': `export * from '${target}';\n` },
      'test/entry.test.ts',
      'no-restricted-imports',
      'only src/index.ts',
    );
  });
}

test('a black-box test cannot import the engine library', () => {
  expectViolation(
    { 'test/entry.test.ts': "export { XmlDocument } from 'libxml2-wasm';\n" },
    'test/entry.test.ts',
    'no-restricted-imports',
  );
});

test('colocated tests can access their own implementation', () => {
  expectClean({
    ...moduleFiles(check),
    [`${check}/value.test.ts`]:
      "import { expect, test } from 'vitest';\nimport { token } from './value';\ntest('token', () => expect(token).toBe(1));\n",
  });
});

test('tests receive no sibling-check exemption', () => {
  expectViolation(
    {
      ...moduleFiles(check),
      ...moduleFiles(sibling),
      [`${check}/source.test.ts`]: "export { token } from '../schema-validation';\n",
    },
    `${check}/source.test.ts`,
    sheriffRule,
  );
});

for (const file of ['src/helpers/orphan.ts', 'src/check/loose.ts', 'src/lint.ts']) {
  test(`rejects unclassified source: ${file}`, () => {
    expectViolation({ [file]: 'export const token = 1;\n' }, file, policyRule, 'Unclassified');
  });
}

test('rejects modules without a public barrel', () => {
  expectViolation(
    { [`${check}/source.ts`]: 'export const token = 1;\n' },
    `${check}/source.ts`,
    policyRule,
    'needs an explicit index.ts',
  );
});

test('rejects nested barrels inside a module', () => {
  expectViolation(
    { ...moduleFiles(check), [`${check}/hints/index.ts`]: 'export const token = 1;\n' },
    `${check}/hints/index.ts`,
    policyRule,
    'Nested public barrels',
  );
});

test('rejects importing a module through its own barrel', () => {
  expectViolation(
    { ...moduleFiles(check), [`${check}/source.ts`]: "export { token } from '.';\n" },
    `${check}/source.ts`,
    policyRule,
    'own public barrel',
  );
});

test('rejects unresolved imports', () => {
  expectViolation(
    { ...moduleFiles(check), [`${check}/source.ts`]: "export { token } from './missing';\n" },
    `${check}/source.ts`,
    policyRule,
    'Cannot resolve',
  );
});

test('rejects computed lazy imports', () => {
  expectViolation(
    {
      ...moduleFiles(areas.shell),
      'src/shell/source.ts': 'export const load = (name: string) => import(name);\n',
    },
    'src/shell/source.ts',
    policyRule,
    'string-literal',
  );
});

test('rejects circular file dependencies', () => {
  expectViolation(
    {
      ...moduleFiles(check),
      [`${check}/a.ts`]: "export { b } from './b';\nexport const a = 1;\n",
      [`${check}/b.ts`]: "export { a } from './a';\nexport const b = 1;\n",
    },
    `${check}/b.ts`,
    policyRule,
    'Circular file',
  );
});

test('rejects module cycles even without a file cycle', () => {
  lint(
    {
      ...moduleFiles(areas.model),
      ...moduleFiles(areas.util),
      'src/model/a.ts': "export { token } from '../util';\n",
      'src/util/a.ts': "export { token } from '../model';\n",
    },
    (_, reports) =>
      assert.ok(
        reports.some((report) =>
          report.messages.some(
            (message) =>
              message.ruleId === policyRule && message.message.includes('Circular module'),
          ),
        ),
        JSON.stringify(reports),
      ),
  );
});

test('inline disable comments cannot bypass dependency rules', () => {
  expectViolation(
    {
      ...moduleFiles(check),
      ...moduleFiles(sibling),
      [`${check}/source.ts`]: `/* eslint-disable ${sheriffRule} */\nexport { token } from '../schema-validation';\n`,
    },
    `${check}/source.ts`,
    sheriffRule,
  );
});

test('unsupported JavaScript source is checked rather than silently skipped', () => {
  expectViolation(
    { ...moduleFiles(check), [`${check}/source.js`]: 'export const value = 1;\n' },
    `${check}/source.js`,
    policyRule,
    'must use TypeScript',
  );
});

test('editor cache invalidates after an edit and does not depend on the working directory', () => {
  lint(
    {
      ...moduleFiles(areas.shell),
      ...moduleFiles(check),
      'src/shell/source.ts': "export { token } from '../check/accepted-root';\n",
    },
    (_, reports, root) => {
      assert.ok(reports.every((report) => report.messages.length === 0));
      const filename = path.join(root, 'src/shell/source.ts');
      const diagnose = () => {
        const messages = [];
        plugin.rules['source-policy']
          .create({
            filename,
            cwd: os.tmpdir(),
            report: (message) => messages.push(message.data.message),
          })
          .Program();
        return messages;
      };
      assert.deepEqual(diagnose(), []);
      fs.writeFileSync(filename, "export { token } from '../check/accepted-root/value';\n");
      assert.ok(diagnose().some((message) => message.includes('deep implementation')));
    },
  );
});

test('source classification names each module by its folder', () => {
  assert.deepEqual(classify('src/index.ts'), { root: '.', type: 'bootstrap' });
  assert.deepEqual(classify('src/shell/lint.ts'), { root: 'src/shell', type: 'shell' });
  assert.deepEqual(classify('src/check/accepted-root/hints/a.ts'), {
    root: 'src/check/accepted-root',
    type: 'check',
  });
  assert.equal(classify('src/check/loose.ts'), undefined);
  assert.equal(classify('test/fixtures.ts'), undefined);
});
