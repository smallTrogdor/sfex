# Lint architecture

## Before changing lint code

1. Identify the owning module and its responsibility below.
2. Keep code that serves one check inside that check. Create only the folders the change needs.
3. Check the import allowlist and use the destination module's public entry point.
4. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` in `lint/`. Also run `npm run test:architecture` when you change modules, imports, dependencies, `sheriff.config.ts`, `eslint.config.js` or `architecture/`.

If placement or a required dependency is not covered here, stop and request a decision. Fix the responsibility instead of bypassing a boundary. Agents must not add architecture exceptions, weaken checks, or move check code into `util` or `model` to make lint pass.

## Design intent

Lint is one bounded context with one language: the lint glossary in `lint/GLOSSARY.md`. Its layout follows the client's folder-based modular monolith in [frontend architecture](./frontend-architecture.md), with names taken from the lint glossary instead of the client's. [ADR 0004](../../lint/docs/adr/0004-checks-do-not-use-the-engine.md) records the decision.

| Client        | Lint            | Responsibility                                               |
| ------------- | --------------- | ------------------------------------------------------------ |
| `shell`       | `shell`         | Composition: runs the engine and the checks in order         |
| `feat/<name>` | `check/<check>` | One capability: turns what the engine found into diagnostics |
| `data-access` | `engine`        | Integration with `libxml2-wasm` and the bundled XSD          |
| `domain`      | `model`         | Plain types and pure functions                               |
| `util`        | `util`          | Technical helpers that know no lint concept                  |

The folder is `model`, not `domain`, because a domain rule is a kind of check and lives in `check/`. Do not introduce a second context, a `shared` folder, a plugin registry or an event bus without an approved decision.

## Directory structure

All paths are relative to `lint/`. The tree describes permitted locations, not scaffolding to generate.

```text
src/
  index.ts                Package entry. Re-exports the shell's public API only.
  shell/
    index.ts              lint() and the public types
    lint.ts               Key check, engine call, order of the checks
  check/
    <check>/              One module per check: well-formedness, accepted-root,
      index.ts            schema-validation, and one per domain rule
      <check>.ts
      <check>.test.ts
      hints.ts            Optional. The check's own hint wording.
  engine/
    index.ts              runEngine and its result type
    ...                   libxml2 adapter, line correction, fact extraction
  model/
    index.ts              Documents, diagnostics, findings, facts
    ...
  util/
    index.ts              Created only when two modules need the same technical helper
test/
  index.ts                Test data that colocated tests may import
  fixtures/               XML fixtures
  *.test.ts               Black-box tests of src/index.ts
architecture/             Enforcement code and its verification tests
```

Use kebab-case names that match the glossary. Name a check folder after the `ruleId` of its diagnostics. Do not add buckets such as `core`, `services`, `helpers` or `rules`.

### Enforced module granularity

- One module each for `shell`, `engine`, `model` and `util`, and one module per check.
- A module exists only when it has code. Every module has an `index.ts`. Do not create nested `index.ts` files.
- Only `src/index.ts` lives outside a module. Any other unclassified file under `src/` fails lint, even if nothing imports it.

## Responsibilities

### Shell: composition

The shell checks that the keys of a document set are unique, calls the engine, passes the engine's results to the checks and decides which checks run. Per document, a check gives diagnostics only when the checks before it give none. The shell owns that order. Then the shell builds the Journey file set from the facts of every document with an AcceptedRoot, also with schema findings, and runs the domain rules on it. The domain rules have no order. A rule that uses another rule's result takes it as a parameter, and the shell passes it ([ADR 0005](../../lint/docs/adr/0005-domain-rules-run-as-an-unordered-chain.md)). The shell holds no hint wording and no rule about SFERA content.

### Check: one capability

A check is a pure function from what the engine found, as `model` types, to diagnostics. It owns its rule id, its messages and its hint classifier. Checks never import each other. When two checks need the same pure logic, decide whether it is a model concept for `model` or a technical helper for `util`.

A domain rule is a check. It receives the Journey file set, which holds the facts of the documents, and returns diagnostics. A rule that other rules depend on also returns what it established, as a `model` type. It never sees XML, XPath or the engine. Lint glossary terms such as "domain rule" apply to checks, not to the `model` folder.

### Engine: the integration with libxml2

The engine is the only module that imports `libxml2-wasm` or the XSD text. It parses, validates, corrects lines past 65 535 (ADR 0003), and releases each document before it returns. It translates the engine's output into `model` types, including the facts that domain rules need. Add a fact to the extraction when a rule needs it. Do not pass engine objects, XPath results or raw messages with a line break out of the engine.

### Model: types and pure functions

The model holds the public types (`LintDocument`, `DocumentSet`, `Diagnostic` and its kinds), the findings and root element that the engine reports, and the facts for domain rules. It also holds the match of a SegmentProfileReference against a SegmentProfile and the wording of a version, because `segment-profile-reference-match` and `segment-profile-referenced` check the two directions of one match and must agree on it (issue #43). Each rule still owns its own messages. Model code has no package imports, no I/O and no environment globals. It imports nothing outside `model`.

### Util

Technical helpers that more than one module needs and that know no lint concept. Keep a helper inside its only user until a second user needs it.

## Import allowlist

The table lists the other modules each module may import. Every module may use its own files through relative imports. Cycles between files or modules are not allowed, including type-only cycles.

| Importing module | Allowed destinations                          |
| ---------------- | --------------------------------------------- |
| `src/index.ts`   | `shell`                                       |
| `shell`          | Checks, `engine`, `model`, `util`             |
| Check            | `model`, `util`                               |
| `engine`         | `model`, `util`, `libxml2-wasm`, the XSD text |
| `model`          | Own files only                                |
| `util`           | Own files only                                |

Additional restrictions:

- Checks and `model` import no package. Their tests may import `vitest`.
- Checks and `model` use no I/O or environment globals such as `fetch`, `process`, `setTimeout` or `globalThis`, because lint runs in Node, in the browser and in a Web Worker.
- Only `engine` imports `libxml2-wasm`. Only `engine` imports the XSD with the `?raw` suffix.
- The rules apply to static imports, lazy imports, type-only imports, `typeof import()` and re-exports.

### Public entry points

Imports between modules target the destination's `index.ts`. A barrel exports selected symbols by name. A public export does not grant permission to an otherwise forbidden caller. Files inside a module import each other directly and never through their own barrel.

```typescript
// src/shell/lint.ts: allowed
import { checkAcceptedRoot } from "../check/accepted-root";
import { runEngine } from "../engine";

// src/check/accepted-root/accepted-root.ts: forbidden, a check cannot use the engine
import { runEngine } from "../../engine";

// src/check/accepted-root/accepted-root.ts: forbidden, a sibling check
import { checkSchemaValidation } from "../schema-validation";

// src/shell/lint.ts: forbidden, a deep import
import { classifySchemaMessage } from "../check/schema-validation/hints";
```

## Tests

- A unit test sits next to its module as `<name>.test.ts` and may use the module's own files. It follows the import allowlist like any other file in that module. A check test builds its input by hand and needs no engine.
- A colocated test may import fixtures and case tables through `test/index.ts`. Code that is not a test may not.
- The shell's tests join modules: `src/shell/lint.test.ts` mocks the engine to test the order of the checks, and `src/shell/hint-cases.test.ts` runs the engine on each case table fixture and passes the result to a check.
- The tests in `test/` are black-box tests. They import only `src/index.ts`, never `libxml2-wasm`, and describe what `lint/README.md` promises.

## Placement decision tree

1. Decides which checks run, or in what order? **Shell**.
2. Turns what the engine found into diagnostics, or words a hint? **Check**, the one that owns the rule id.
3. Calls `libxml2-wasm`, reads the XSD, or reads the bytes of a document? **Engine**.
4. A type or pure function that more than one module needs and that names a lint or SFERA concept? **Model**.
5. A technical helper that more than one module needs? **Util**. Otherwise keep it with its only user.
6. No answer, or several? Request a decision rather than invent a category.

## Enforcement and exceptions

Read [lint architecture enforcement](./lint-architecture-enforcement.md) when you change the checks, dependencies that affect them or CI, and when you diagnose a boundary error.

An exception requires human approval, a narrow explanation of the trade-off, explicit enforcement configuration and a regression test in `architecture/architecture.test.cjs`.
