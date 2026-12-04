# Lint architecture enforcement

The responsibilities and the import allowlist live in [lint architecture](./lint-architecture.md). Read that first. This file describes how the rules are checked and where automation stops.

## Check implementation

All commands run from `lint/`.

| Mechanism                            | Responsibility                                                                                                                                                 |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sheriff.config.ts`                  | Module tags, dependency direction, the sibling-check prohibition, test data only for `*.test.ts` files, the ignored `xsd?raw` import                           |
| Sheriff ESLint plugin                | Evaluates the dependency and encapsulation rules for every file in `src/`, tests included                                                                      |
| `architecture/source-policy.cjs`     | Source classification, required barrels, strict public-entry imports, pure modules, XSD text only in `engine`, test data only in tests, file and module cycles |
| `eslint.config.js`                   | Enables the checks, rejects inline disables, keeps `libxml2-wasm` in `engine`, restricts globals in checks and `model`, keeps `test/` black-box                |
| `architecture/architecture.test.cjs` | Temporary projects that run the real ESLint and Sheriff setup with passing and failing imports                                                                 |

The source policy is a copy of `client/architecture/source-policy.cjs` with a lint classifier and lint rules. The graph, barrel and cycle code is the same. Move the shared part into a tool at the repo root when a third component needs it, not before.

Sheriff alone does not cover these rules, so the source policy adds them:

- Sheriff permits a deep import of a publicly exported symbol. The policy requires imports through `index.ts`.
- Sheriff's ESLint visitors skip `typeof import('./module')`. The policy passes those imports to Sheriff's core API.
- Sheriff does not detect cycles. The policy checks both the file graph and the module graph.
- Unknown files under `src/` would otherwise fall into Sheriff's root module. The policy rejects any location outside the layout.
- Sheriff resolves no `?raw` import. The policy allows the XSD import only in `engine`.

`src/index.ts` is tagged `type:entry`, because Sheriff makes `src/` a module when it has an `index.ts`. `test/` is tagged `type:test-data` and has a barrel, so colocated tests import test data through `test/index.ts`.

## Running and maintaining checks

- `npm run lint` checks the source, the tests and the enforcement code.
- `npm run test:architecture` verifies the policy against temporary projects. It does not add files to `src/`.
- `npm test` and `npm run build` stay independent checks. A clean lint is not evidence that the checks run in the right order.

When you change a boundary, change the rule in `lint-architecture.md`, the Sheriff configuration or the source policy, and the passing and failing cases in `architecture/architecture.test.cjs` together. If a rule cannot be expressed, report the gap instead of claiming it is enforced.

## Rules that still require judgment

Import checks do not prove responsibility. Agents and reviewers must still verify:

- The shell holds composition only. Hint wording and rules about SFERA content belong in a check.
- A check owns its rule id and does not decide whether another check runs.
- The engine translates. It does not decide whether a finding is a problem. That is a check's job.
- Facts for domain rules are plain data with a line. Engine objects and XPath strings do not leave the engine.
- Checks and `model` are pure. Restricted globals and package imports catch common violations, not every side effect.
- Barrels export only intentional APIs.

## CI

`.github/workflows/check-lint.yml` runs the typecheck, ESLint, the architecture verification, the formatting check, the tests and the build on pull requests that touch `lint/` and on pushes to `main`.
