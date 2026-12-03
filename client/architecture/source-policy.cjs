const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { violatesDependencyRule } = require('@sheriff-arch/sheriff-core');

const bootstrapFiles = new Set([
  'src/main.ts',
  'src/app/app.ts',
  'src/app/app.config.ts',
  'src/app/app.routes.ts',
  'src/app/app.spec.ts',
  'src/app/app.config.spec.ts',
  'src/app/app.routes.spec.ts',
]);

function classify(relativeFile) {
  if (bootstrapFiles.has(relativeFile)) return { root: '.', type: 'bootstrap' };
  const parts = relativeFile.split('/');
  if (parts[0] !== 'src' || parts[1] !== 'app') return undefined;
  const [, , scope, type, name] = parts;
  if (scope === 'shared') {
    if (type === 'util' && parts.length >= 5) {
      return { root: 'src/app/shared/util', scope, type };
    }
    if (type === 'ui' && parts.length >= 6) {
      return { root: parts.slice(0, 5).join('/'), scope, type };
    }
    return undefined;
  }
  if (scope !== 'workspace') return undefined;
  if (['shell', 'data-access', 'domain', 'util'].includes(type) && parts.length >= 5) {
    return { root: parts.slice(0, 4).join('/'), scope, type };
  }
  if (['feat', 'ui'].includes(type) && parts.length >= 6) {
    const owner = `src/app/workspace/feat/${name}`;
    if (type === 'feat' && parts[5] === 'ui') {
      if (parts.length < 8) return undefined;
      return { root: parts.slice(0, 7).join('/'), scope, type: 'ui', owner };
    }
    return { root: parts.slice(0, 5).join('/'), scope, type };
  }
  return undefined;
}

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
    if (!relative.endsWith('.ts')) report(source, 'Application source must use TypeScript (.ts).');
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
        if (/\.(css|scss|svg|png|jpg|webp|json)$/.test(specifier)) continue;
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
          report(node, 'Application code must not import implementation files outside src/.');
        }
        if (
          module.type === 'domain' &&
          !(relative.endsWith('.spec.ts') && specifier === 'vitest')
        ) {
          report(
            node,
            'Domain code has no external package dependencies. Approve pure libraries explicitly before use.',
          );
        }
        if (module.type === 'ui') {
          if (/^(?:@angular\/common\/http|rxjs\/(?:ajax|webSocket))/.test(specifier)) {
            report(node, 'Presentation UI must not import data-loading APIs.');
          }
          if (specifier === '@angular/router') {
            const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
            const bindings = clause?.namedBindings;
            if (
              !bindings ||
              !ts.isNamedImports(bindings) ||
              clause.name ||
              bindings.elements.some(
                (item) =>
                  !['RouterLink', 'RouterLinkActive'].includes(
                    (item.propertyName ?? item.name).text,
                  ),
              )
            ) {
              report(
                node,
                'UI may import RouterLink/RouterLinkActive only; workflow navigation belongs in features.',
              );
            }
          }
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
      if (target.owner && module.root !== target.owner && module.owner !== target.owner) {
        report(node, 'Feature-private UI is accessible only inside its owning feature.');
      }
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
              if (!configFile) throw new Error('Application source needs a sheriff.config.ts.');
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
