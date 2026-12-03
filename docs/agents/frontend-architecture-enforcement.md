# Frontend architecture enforcement

The normative responsibilities and import allowlist live in [frontend architecture](./frontend-architecture.md). Read that first. This file describes how those rules are checked and the limits of automation.

## Check implementation

All frontend commands run from `client/`; use the scripts in `package.json`.

| Mechanism                            | Responsibility                                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `sheriff.config.ts`                  | Explicit module tags, workspace/shared scope restrictions, dependency direction, sibling-feature prohibition                     |
| Sheriff ESLint plugin                | Evaluates dependency and encapsulation rules for linted source, including tests                                                  |
| `architecture/source-policy.cjs`     | Source classification, required barrels, strict public-entry imports, private-UI ownership, resolved dependency graph and cycles |
| `eslint.config.js`                   | Enables the checks; rejects inline disables and restricts known domain/UI I/O and UI loading APIs                                |
| `architecture/architecture.test.cjs` | Disposable projects exercising the actual ESLint/Sheriff integration, with passing and failing imports                           |

Use the current `@sheriff-arch` packages, not their deprecated `@softarc` predecessors. Their declared peer ranges support this project's ESLint and TypeScript versions; the verification suite checks actual behavior. Re-run it when changing Sheriff, ESLint, TypeScript, module paths, or architectural rules.

Sheriff alone is insufficient for this policy:

- It permits deep imports of publicly exported implementation. The supplementary rule requires imports through `index.ts`.
- Its ESLint visitors omit import-type expressions such as `typeof import('./module')`. The supplementary rule passes those dependencies to Sheriff's public core API, using the same dependency policy.
- It does not implement cycle checking. The supplementary rule checks both file and module graphs, including cycles that do not form a file-level loop.
- Unknown source files can otherwise become part of the implicit root. The supplementary rule rejects locations outside our explicit bootstrap/module layout.
- Feature-private UI needs both presentation restrictions and owner-only visibility. It is tagged as UI by Sheriff and additionally checked for ownership.

The supplementary graph uses TypeScript module resolution, including configured path aliases, rather than matching import text alone. It scans all source files, including unreferenced files and tests. Lint's source glob includes nonstandard JS/TS variants so unsupported application source cannot silently escape checks. App source must be `.ts`. Source symlinks are unsupported; the check fails rather than following an opaque boundary.

All code imports must resolve; ignored asset imports are limited to the explicit asset-extension list in the checker. Dynamic import paths must be string literals. Re-exports and type imports are dependencies too. Internal imports use relative paths and do not route through the module's own barrel.

The source checker caches graph results for an ESLint session and invalidates on source or root tsconfig changes, including in persistent editor processes. Changes to ESLint/Sheriff configuration may require restarting the editor's ESLint server.

## Running and maintaining checks

- `npm run lint` checks application source and the enforcement implementation. Editors using this ESLint configuration receive the same source diagnostics.
- `npm run test:architecture` verifies the policy against temporary projects. It does not create permanent feature scaffolding or include intentionally invalid code in the Angular build.
- Application tests and the production build remain independent checks; a successful lint is not evidence that routing or DI works.

When changing a boundary, update its normative rule, Sheriff configuration/classification as applicable, and positive and negative verification cases together. If a desired rule cannot be expressed, report the gap rather than silently permitting it or claiming it is enforced. Keep new exceptions narrow and obtain approval first.

## Rules that still require judgment

Import checks do not prove semantic responsibility. Agents and reviewers must still verify:

- A proposed business-context boundary is justified by models/language/responsibility.
- Shells contain composition, UI contains presentation, and helpers do not hide business workflows or external I/O.
- Technical UI dependencies do not load business data indirectly; known blocked imports/globals are not a complete effect system.
- Domain code is pure. Restricted globals and package imports catch common violations, not every possible side effect or indirect platform access.
- Business state has a single owner, correct provider lifetime, readonly public model shapes, and meaningful commands. Angular DI can create duplicates despite a valid import graph.
- Models are translated where meanings differ without introducing ceremonial copies.
- Public barrels export only intentional APIs. Encapsulation does not determine whether an API is well designed.

## CI and merge protection

`.github/workflows/deploy-client.yml` runs lint, architecture verification, formatting, application tests, and the production build for pull requests and pushes to `main`. Deployment and Pages artifacts are restricted to `main`. Concurrency is scoped per ref so a pull-request run does not cancel the main deployment.

Repository administrators must configure a GitHub branch ruleset/protection rule for `main` requiring the **Check and build client** status check before merging. Workflow configuration alone does not enforce that merge requirement. This repository change does not configure remote GitHub settings.
