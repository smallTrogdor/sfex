const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { classify, plugin } = require('./source-policy.cjs');

const client = path.resolve(__dirname, '..');
const policyRule = 'architecture/source-policy';
const sheriffRule = '@sheriff-arch/sheriff/dependency-rule';
const base = 'src/app/workspace';

function moduleFiles(directory) {
  return {
    [`${directory}/index.ts`]: "export { token } from './value';\n",
    [`${directory}/value.ts`]: 'export const token = 1;\n',
  };
}

function lint(files, inspect) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sfex-architecture-')));
  try {
    const fixture = {
      'src/main.ts': 'export {};\n',
      'tsconfig.json': JSON.stringify({
        compilerOptions: {
          module: 'preserve',
          moduleResolution: 'bundler',
          target: 'ES2022',
          paths: { '@app/*': ['./src/app/*'] },
        },
      }),
      'sheriff.config.ts': fs.readFileSync(path.join(client, 'sheriff.config.ts'), 'utf8'),
      ...files,
    };
    for (const [file, contents] of Object.entries(fixture)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), contents);
    }
    fs.symlinkSync(path.join(client, 'node_modules'), path.join(root, 'node_modules'), 'dir');
    const result = spawnSync(
      process.execPath,
      [
        path.join(client, 'node_modules/eslint/bin/eslint.js'),
        '--config',
        path.join(client, 'eslint.config.js'),
        '--format',
        'json',
        'src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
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
  shell: `${base}/shell`,
  feat: `${base}/feat/target`,
  ui: `${base}/ui/target`,
  'data-access': `${base}/data-access`,
  domain: `${base}/domain`,
  util: `${base}/util`,
};
const allowed = {
  shell: ['feat', 'ui', 'data-access', 'domain', 'util'],
  feat: ['ui', 'data-access', 'domain', 'util'],
  ui: ['ui', 'domain', 'util'],
  'data-access': ['data-access', 'domain', 'util'],
  domain: ['domain'],
  util: ['util'],
};

for (const [type, source] of Object.entries(areas)) {
  test(`Sheriff enforces the ${type} dependency row`, () => {
    const from =
      type === 'feat' ? `${base}/feat/source` : type === 'ui' ? `${base}/ui/source` : source;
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

const feature = `${base}/feat/search`;
const ui = `${base}/ui/widget`;
const privateUi = `${feature}/ui/toolbar`;

test('valid feature imports use a public API, including path aliases', () => {
  lint(
    {
      ...moduleFiles(feature),
      ...moduleFiles(ui),
      [`${feature}/source.ts`]: "export { token } from '@app/workspace/ui/widget';\n",
    },
    (_, reports) =>
      assert.ok(
        reports.every((report) => report.messages.length === 0),
        JSON.stringify(reports),
      ),
  );
});

for (const [label, statement] of [
  ['relative deep import', "export { token } from '../../ui/widget/value';"],
  ['aliased deep import', "export { token } from '@app/workspace/ui/widget/value';"],
  ['type-only deep import', "export type { token } from '../../ui/widget/value';"],
  ['import-type deep import', "export type Token = typeof import('../../ui/widget/value').token;"],
  ['lazy deep import', "export const load = () => import('../../ui/widget/value');"],
]) {
  test(`rejects ${label}, even when the symbol is publicly exported`, () => {
    expectViolation(
      { ...moduleFiles(feature), ...moduleFiles(ui), [`${feature}/source.ts`]: `${statement}\n` },
      `${feature}/source.ts`,
      policyRule,
      'deep implementation',
    );
  });
}

test('a re-export cannot smuggle a sibling feature through a lower layer', () => {
  expectViolation(
    {
      ...moduleFiles(feature),
      ...moduleFiles(ui),
      [`${ui}/source.ts`]: "export { token } from '../../feat/search';\n",
    },
    `${ui}/source.ts`,
    sheriffRule,
  );
});

test('private UI can be consumed by its owner', () => {
  lint(
    {
      ...moduleFiles(feature),
      ...moduleFiles(privateUi),
      [`${feature}/source.ts`]: "export { token } from './ui/toolbar';\n",
    },
    (_, reports) =>
      assert.ok(
        reports.every((report) => report.messages.length === 0),
        JSON.stringify(reports),
      ),
  );
});

test('a sibling feature cannot consume private UI', () => {
  const sibling = `${base}/feat/editor`;
  expectViolation(
    {
      ...moduleFiles(sibling),
      ...moduleFiles(feature),
      ...moduleFiles(privateUi),
      [`${sibling}/source.ts`]: "export { token } from '../search/ui/toolbar';\n",
    },
    `${sibling}/source.ts`,
    policyRule,
    'owning feature',
  );
});

test('private UI cannot import parent workflow implementation', () => {
  expectViolation(
    {
      ...moduleFiles(feature),
      ...moduleFiles(privateUi),
      [`${privateUi}/source.ts`]: "export { token } from '../..';\n",
    },
    `${privateUi}/source.ts`,
    sheriffRule,
  );
});

test('shared code cannot import workspace code', () => {
  const shared = 'src/app/shared/ui/widget';
  expectViolation(
    {
      ...moduleFiles(shared),
      ...moduleFiles(ui),
      [`${shared}/source.ts`]: "export { token } from '../../../workspace/ui/widget';\n",
    },
    `${shared}/source.ts`,
    sheriffRule,
  );
});

test('bootstrap cannot reach a context store', () => {
  expectViolation(
    {
      ...moduleFiles(areas['data-access']),
      'src/app/app.config.ts': "export { token } from './workspace/data-access';\n",
    },
    'src/app/app.config.ts',
    sheriffRule,
  );
});

test('colocated tests can access their own implementation', () => {
  lint(
    {
      ...moduleFiles(feature),
      [`${feature}/value.spec.ts`]:
        "import { token } from './value';\ndescribe('token', () => { it('exists', () => { expect(token).toBe(1); }); });\n",
    },
    (_, reports) =>
      assert.ok(
        reports.every((report) => report.messages.length === 0),
        JSON.stringify(reports),
      ),
  );
});

test('tests receive no sibling-feature exemption', () => {
  const sibling = `${base}/feat/editor`;
  expectViolation(
    {
      ...moduleFiles(feature),
      ...moduleFiles(sibling),
      [`${feature}/source.spec.ts`]: "export { token } from '../editor';\n",
    },
    `${feature}/source.spec.ts`,
    sheriffRule,
  );
});

for (const file of ['src/app/services/orphan.ts', 'src/app/other/feat/example/index.ts']) {
  test(`rejects unclassified source: ${file}`, () => {
    expectViolation({ [file]: 'export const token = 1;\n' }, file, policyRule, 'Unclassified');
  });
}

test('rejects modules without a public barrel', () => {
  expectViolation(
    { [`${feature}/source.ts`]: 'export const token = 1;\n' },
    `${feature}/source.ts`,
    policyRule,
    'needs an explicit index.ts',
  );
});

test('rejects importing a module through its own barrel', () => {
  expectViolation(
    { ...moduleFiles(feature), [`${feature}/source.ts`]: "export { token } from '.';\n" },
    `${feature}/source.ts`,
    policyRule,
    'own public barrel',
  );
});

test('rejects unresolved imports', () => {
  expectViolation(
    { ...moduleFiles(feature), [`${feature}/source.ts`]: "export { token } from './missing';\n" },
    `${feature}/source.ts`,
    policyRule,
    'Cannot resolve',
  );
});

test('rejects computed lazy imports', () => {
  expectViolation(
    {
      ...moduleFiles(feature),
      [`${feature}/source.ts`]: 'export const load = (name: string) => import(name);\n',
    },
    `${feature}/source.ts`,
    policyRule,
    'string-literal',
  );
});

test('rejects circular file dependencies', () => {
  expectViolation(
    {
      ...moduleFiles(feature),
      [`${feature}/a.ts`]: "export { b } from './b';\nexport const a = 1;\n",
      [`${feature}/b.ts`]: "export { a } from './a';\nexport const b = 1;\n",
    },
    `${feature}/b.ts`,
    policyRule,
    'Circular file',
  );
});

test('rejects module cycles even without a file cycle', () => {
  const otherUi = `${base}/ui/other`;
  lint(
    {
      ...moduleFiles(ui),
      ...moduleFiles(otherUi),
      [`${ui}/a.ts`]: "export { token } from '../other';\n",
      [`${otherUi}/a.ts`]: "export { token } from '../widget';\n",
    },
    (_, reports) =>
      assert.ok(
        reports.some((report) =>
          report.messages.some(
            (message) =>
              message.ruleId === policyRule && message.message.includes('Circular module'),
          ),
        ),
      ),
  );
});

test('domain code cannot import Angular', () => {
  expectViolation(
    {
      ...moduleFiles(areas.domain),
      [`${areas.domain}/source.ts`]: "export { signal } from '@angular/core';\n",
    },
    `${areas.domain}/source.ts`,
    policyRule,
    'no external package',
  );
});

test('domain code cannot use browser globals', () => {
  expectViolation(
    {
      ...moduleFiles(areas.domain),
      [`${areas.domain}/source.ts`]: "export const load = () => fetch('/example');\n",
    },
    `${areas.domain}/source.ts`,
    'no-restricted-globals',
  );
});

test('UI cannot import Router for workflow navigation', () => {
  expectViolation(
    { ...moduleFiles(ui), [`${ui}/source.ts`]: "export { Router } from '@angular/router';\n" },
    `${ui}/source.ts`,
    policyRule,
    'RouterLink',
  );
});

test('UI may render supplied router links', () => {
  lint(
    {
      ...moduleFiles(ui),
      [`${ui}/source.ts`]:
        "import { RouterLink } from '@angular/router';\nexport const directive = RouterLink;\n",
    },
    (_, reports) =>
      assert.ok(
        reports.every((report) => report.messages.length === 0),
        JSON.stringify(reports),
      ),
  );
});

test('inline disable comments cannot bypass dependency rules', () => {
  expectViolation(
    {
      ...moduleFiles(feature),
      ...moduleFiles(areas.feat),
      [`${feature}/source.ts`]: `/* eslint-disable ${sheriffRule} */\nexport { token } from '../target';\n`,
    },
    `${feature}/source.ts`,
    sheriffRule,
  );
});

for (const [label, statement] of [
  ['type-only sibling import', "export type { token } from '../target';"],
  ['import-type sibling import', "export type Token = typeof import('../target').token;"],
  ['lazy sibling import', "export const load = () => import('../target');"],
]) {
  test(`Sheriff rejects ${label} through a public API`, () => {
    expectViolation(
      {
        ...moduleFiles(feature),
        ...moduleFiles(areas.feat),
        [`${feature}/source.ts`]: `${statement}\n`,
      },
      `${feature}/source.ts`,
      label.startsWith('import-type') ? policyRule : sheriffRule,
    );
  });
}

test('UI cannot load data through fetch', () => {
  expectViolation(
    { ...moduleFiles(ui), [`${ui}/source.ts`]: "export const load = () => fetch('/example');\n" },
    `${ui}/source.ts`,
    'no-restricted-globals',
  );
});

test('unsupported JavaScript source is checked rather than silently skipped', () => {
  expectViolation(
    { ...moduleFiles(feature), [`${feature}/source.js`]: 'export const value = 1;\n' },
    `${feature}/source.js`,
    policyRule,
    'must use TypeScript',
  );
});

test('editor cache invalidates after an edit and does not depend on the working directory', () => {
  lint(
    {
      ...moduleFiles(feature),
      ...moduleFiles(ui),
      [`${feature}/source.ts`]: "export { token } from '../../ui/widget';\n",
    },
    (_, reports, root) => {
      assert.ok(reports.every((report) => report.messages.length === 0));
      const filename = path.join(root, feature, 'source.ts');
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
      fs.writeFileSync(filename, "export { token } from '../../ui/widget/value';\n");
      assert.ok(diagnose().some((message) => message.includes('deep implementation')));
    },
  );
});

test('source classification recognizes private UI before the enclosing feature', () => {
  assert.equal(classify(`${privateUi}/toolbar.ts`).type, 'ui');
  assert.equal(classify(`${privateUi}/toolbar.ts`).owner, feature);
});
