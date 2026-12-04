const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { violatesDependencyRule } = require('@sheriff-arch/sheriff-core');

// The package entry is the only source file outside a module.
const entryFile = 'src/index.ts';

// Modules whose code must stay pure: no package imports apart from the test runner.
const pureTypes = new Set(['check', 'model']);

function classify(relativeFile) {
  if (relativeFile === entryFile) return { root: '.', type: 'bootstrap' };
  const parts = relativeFile.split('/');
  if (parts[0] !== 'src') return undefined;
  const [, type] = parts;
  if (['shell', 'engine', 'model', 'util'].includes(type) && parts.length >= 3) {
    return { root: parts.slice(0, 2).join('/'), type };
  }
  if (type === 'check' && parts.length >= 4) {
    return { root: parts.slice(0, 3).join('/'), type };
  }
  return undefined;
}

const isTest = (file) => file.endsWith('.test.ts');

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Source symlinks are not supported: ${file}`);
    if (entry.isDirectory()) return sourceFiles(file);
    return /\.(?:[cm]?ts|tsx|[cm]?js|jsx)$/.test(file) ? [file] : [];
  });
}

// Collect every dependency form, including type-only and lazy-loading imports.
function collectImports(source, report) {
  const imports = [];
  function add(node, argument) {
    if (argument && ts.isStringLiteralLike(argument)) {
      imports.push({ node, specifier: argument.text });
    } else {
      report(node, 'Use a string-literal import so architecture checks can resolve its target.');
    }
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) add(node, node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      add(node, ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined);
    } else if (ts.isImportEqualsDeclaration(node)) {
      report(node, 'Use ES module imports, not import-equals.');
    } else if (ts.isCallExpression(node)) {
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node, node.arguments[0]);
      if (ts.isIdentifier(node.expression) && node.expression.text === 'require') {
        report(node, 'Use ES module imports, not require().');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return imports;
}

function inspectProject(root) {
  const issues = new Map();
  const graph = new Map();
  const moduleGraph = new Map();
  const slash = (file) => path.relative(root, file).split(path.sep).join('/');
  const configuration = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
  if (configuration.error)
    throw new Error(ts.flattenDiagnosticMessageText(configuration.error.messageText, '\n'));
  const parsed = ts.parseJsonConfigFileContent(configuration.config, ts.sys, root);
  const options = { moduleResolution: ts.ModuleResolutionKind.Bundler, ...parsed.options };
  const resolutionCache = ts.createModuleResolutionCache(root, (file) => file, options);
  const files = sourceFiles(path.join(root, 'src'));

  for (const file of files) {
    const relative = slash(file);
    const module = classify(relative);
    const source = ts.createSourceFile(
      file,
      fs.readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const errors = [];
    issues.set(file, errors);
    const report = (node, message) => {
      const position = source.getLineAndCharacterOfPosition(node.getStart(source));
      errors.push({ message, line: position.line + 1, column: position.character + 1 });
    };
    if (!relative.endsWith('.ts')) report(source, 'Lint source must use TypeScript (.ts).');
    if (!module) {
      report(
        source,
        `Unclassified source location: ${relative}. Use a documented architectural module.`,
      );
      continue;
    }
    if (module.type !== 'bootstrap') {
      if (!fs.existsSync(path.join(root, module.root, 'index.ts'))) {
        report(
          source,
          `Architectural module ${module.root} needs an explicit index.ts public API.`,
        );
      }
      if (path.basename(file) === 'index.ts' && relative !== `${module.root}/index.ts`) {
        report(source, 'Nested public barrels require an explicitly configured module boundary.');
      }
    }
    const edges = [];
    graph.set(file, edges);
    for (const { node, specifier } of collectImports(source, report)) {
      const resolved = ts.resolveModuleName(
        specifier,
        file,
        options,
        ts.sys,
        resolutionCache,
      ).resolvedModule;
      if (!resolved) {
        // ADR 0002: Vite inlines the XSD text, and only the engine compiles the schema.
        if (/\.xsd\?raw$/.test(specifier)) {
          if (module.type !== 'engine') {
            report(node, 'Only the engine module may import the XSD text.');
          }
          continue;
        }
        report(
          node,
          `Cannot resolve import "${specifier}"; architecture checks must resolve every code dependency.`,
        );
        continue;
      }
      const targetFile = path.resolve(resolved.resolvedFileName);
      const target = classify(slash(targetFile));
      const internal = targetFile.startsWith(path.join(root, 'src') + path.sep);
      if (!internal) {
        if (specifier.startsWith('.') || !resolved.isExternalLibraryImport) {
          const testData = targetFile.startsWith(path.join(root, 'test') + path.sep);
          if (!testData) {
            report(node, 'Lint source must not import implementation files outside src/.');
          } else if (!isTest(relative)) {
            report(node, 'Only colocated tests may import from test/.');
          } else if (slash(targetFile) !== 'test/index.ts') {
            report(node, 'Import test data through test/index.ts.');
          }
        } else if (pureTypes.has(module.type) && !(isTest(relative) && specifier === 'vitest')) {
          report(
            node,
            `The ${module.type} module is pure and has no package dependencies. Approve pure libraries explicitly before use.`,
          );
        }
        continue;
      }
      if (!target) {
        report(node, `Import targets unclassified source: ${slash(targetFile)}.`);
        continue;
      }
      // Sheriff's ESLint visitors omit TSImportType (e.g. typeof import('./module')).
      // Delegate these dependencies to its public core API using the same policy.
      if (ts.isImportTypeNode(node)) {
        const violation = violatesDependencyRule(file, specifier, true, source.text);
        if (violation) report(node, `Sheriff dependency rule: ${violation}`);
      }
      edges.push({ target: targetFile, node, report });
      if (module.root === target.root) {
        if (path.basename(targetFile) === 'index.ts' && path.basename(file) !== 'index.ts') {
          report(node, 'Use direct relative imports internally, not your own public barrel.');
        }
        if (!specifier.startsWith('.')) report(node, 'Use relative imports within a module.');
      } else {
        if (target.type !== 'bootstrap' && slash(targetFile) !== `${target.root}/index.ts`) {
          report(node, `Import ${target.root}/index.ts instead of a deep implementation file.`);
        }
        const moduleEdges = moduleGraph.get(module.root) ?? [];
        moduleEdges.push({ target: target.root, node, report });
        moduleGraph.set(module.root, moduleEdges);
      }
    }
  }

  // Check both file cycles and module cycles: a module cycle need not form a file cycle.
  function reportCycles(dependencies, label) {
    const active = new Set();
    const done = new Set();
    const stack = [];
    function visit(file) {
      if (done.has(file)) return;
      active.add(file);
      stack.push(file);
      for (const edge of dependencies.get(file) ?? []) {
        if (active.has(edge.target)) {
          const cycle = [...stack.slice(stack.indexOf(edge.target)), edge.target];
          edge.report(
            edge.node,
            `${label}: ${cycle.map((item) => (path.isAbsolute(item) ? slash(item) : item)).join(' → ')}.`,
          );
        } else {
          visit(edge.target);
        }
      }
      stack.pop();
      active.delete(file);
      done.add(file);
    }
    for (const file of dependencies.keys()) visit(file);
  }
  reportCycles(graph, 'Circular file dependency');
  reportCycles(moduleGraph, 'Circular module dependency');
  return issues;
}

const projects = new Map();
module.exports = {
  classify,
  inspectProject,
  plugin: {
    rules: {
      'source-policy': {
        meta: { type: 'problem', schema: [], messages: { violation: '{{message}}' } },
        create(context) {
          return {
            Program() {
              const configFile = ts.findConfigFile(
                path.dirname(context.filename),
                ts.sys.fileExists,
                'sheriff.config.ts',
              );
              if (!configFile) throw new Error('Lint source needs a sheriff.config.ts.');
              const root = path.dirname(configFile);
              // ESLint editor servers persist across edits; invalidate when any source changes.
              const stamp =
                sourceFiles(path.join(root, 'src'))
                  .map((file) => {
                    const stat = fs.statSync(file);
                    return `${file}:${stat.mtimeMs}:${stat.ctimeMs}:${stat.size}`;
                  })
                  .join('|') + fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf8');
              if (projects.get(root)?.stamp !== stamp) {
                projects.set(root, { stamp, issues: inspectProject(root) });
              }
              for (const issue of projects.get(root).issues.get(path.resolve(context.filename)) ??
                []) {
                context.report({
                  loc: { line: issue.line, column: issue.column - 1 },
                  messageId: 'violation',
                  data: issue,
                });
              }
            },
          };
        },
      },
    },
  },
};
