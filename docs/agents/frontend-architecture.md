# Frontend architecture

## Before changing frontend code

1. Identify the owning context, responsibility, and enforced module below.
2. Keep single-feature implementation local. Create only the folders the change needs.
3. Check the import allowlist and use the destination module's public entry point.
4. Check state ownership and lifetime before introducing a provider or mutable state.
5. Run frontend lint, architecture verification tests, application tests, and the build before declaring an architecture change complete. For other frontend changes, run lint and the relevant tests; run the build when changing routes, providers, imports, or dependencies. Commands live in `client/package.json`.

If placement or a required dependency is not covered here, stop and request a decision. Fix the responsibility or ownership instead of bypassing a boundary. Agents must not add architecture exceptions, weaken checks, or relocate business code into shared code to make lint pass.

## Design intent

Optimize for **low coupling and low cognitive load**. This is a folder-based modular monolith: one Angular application, one deployment, explicitly enforced internal boundaries. Do not introduce Nx, micro frontends, state libraries, mandatory facades, repository interfaces, or speculative layers without a concrete requirement and an approved decision.

Use DDD to identify boundaries by language, models, rules, and responsibilities—not by screens, nouns, or technical concerns. The initial business context is **workspace**. Viewing, editing, searching, and validation are cooperating capabilities, not automatically separate bounded contexts. A feature is a user-facing capability, not necessarily a route.

Introduce another context only after identifying the different model/language or independent responsibility and explicitly deciding how it integrates. Direct imports between contexts are forbidden by default. A future integration needs a deliberately exposed contract and consumer-side translation where meanings differ. Do not add a generic event bus to evade dependencies.

## Directory structure

All paths below are relative to `client/src/app/`. The tree describes permitted locations, not scaffolding to generate.

```text
app.ts / app.html           Application root: router outlet and composition
app.config.ts              Application-wide technical configuration
app.routes.ts              Application entry routes; lazy-load the workspace
app.spec.ts                Application composition tests
workspace/
  shell/
    index.ts               Public workspace composition/route entry
    workspace-page/        Page composing features; child routes when needed
  feat/
    <use-case>/
      index.ts             Public feature component/API
      <use-case>.ts         Workflow/container component
      <use-case>.spec.ts
      ui/
        <component>/       Optional feature-private presentation module
          index.ts
          <component>.ts
  ui/
    <component>/           Presentation deliberately reusable in this context
      index.ts
      <component>.ts
  data-access/
    index.ts               Selected stores and integration APIs
    ...                    Separate state services and adapters as needed
  domain/
    index.ts               Selected models and pure business operations
    ...
  util/
    index.ts               Context-local technical utilities
    ...
shared/
  ui/
    <component>/           Business-independent presentation
      index.ts
      <component>.ts
  util/
    index.ts               Business-independent technical utilities
    ...
```

Use descriptive kebab-case names and colocate templates, styles, and `.spec.ts` files with their implementation. Do not add synonymous top-level buckets such as `core`, `services`, `components`, or `helpers`.

### Enforced module granularity

- One module for `workspace/shell`, each feature, each context/shared UI component, and each feature-private UI component.
- Initially one module each for workspace `data-access`, `domain`, `util`, and shared `util`. Keep their public exports small; internal files/subfolders do not each need a barrel.
- Additional enforced submodules require a deliberate configuration change and verification tests. Do not create arbitrary nested `index.ts` files.
- A module exists only when it has code. Every existing module has an `index.ts`.
- Only `src/main.ts` and the explicitly enumerated `app*` bootstrap/configuration/route/test files may live outside those modules. Unclassified source fails lint even if nothing imports it. Source symlinks are unsupported.

## Responsibilities

### Shell: composition

A context shell arranges features, owns page layout and child-route composition, and may wire their inputs and outputs. It can access context state when composition needs it. Keep business rules and reusable workflow behavior outside the shell.

Several features may appear together on one page. They cooperate through explicit inputs/outputs or context-owned state, not by importing each other. Do not split every toolbar or button into a feature.

### Feature (`feat`): user-facing workflow

A feature connects presentation to a use case: handle UI intent, invoke state commands, coordinate loading/saving, and navigate when appropriate. Keep feature-local transient workflow state here.

Features never import sibling features, including their types or re-exported implementation. Features can contain private UI modules. Move private UI into `workspace/ui` when intentionally making it available to other capabilities, not just because it has a template.

### UI: presentation through inputs and outputs

UI receives business data explicitly and emits user intent. It does not load data, inject business stores/facades, access persistence, or coordinate workflows. This applies equally to reusable UI and feature-private UI.

Allowed: Angular inputs/outputs, forms, local interaction state (expanded sections, focus, uncommitted input), accessibility helpers, and pure display computations. A component can be domain-specific, complex, or used once and still be UI. Technical DI for presentation is allowed; DI is not a back door to business data.

UI may render a supplied link using `RouterLink`/`RouterLinkActive` or an anchor. Programmatic workflow navigation belongs in a feature. Domain-dependent decisions must be implemented in domain rules and enforced by the application, not only hidden in template conditions.

Use Lyne components directly where appropriate. Create wrappers only for a concrete application-level presentation requirement.

### Data access: application state and external integrations

This includes local files, persistence, external-format/schema validation execution, and worker adapters—not only HTTP. State services and external adapters are separate implementation units; avoid one all-knowing service.

Adapters own parsing, serialization, and translation between external representations and internal models. Separate models when rules or meaning require it; do not mechanically duplicate identical external/domain/store/UI interfaces. Pure business validation belongs in `domain`; external-format/schema validation and its execution belong at the integration boundary.

### Domain: models and business rules

Plain TypeScript types and pure functions are sufficient. Domain code has no Angular, signals, DI, UI libraries, browser APIs, persistence, or I/O. It does not import technical utilities from another category.

There are no external package dependencies by default. A demonstrably pure third-party dependency requires explicit approval and an enforcement update. Colocated domain tests may import `vitest`, or use the existing global test APIs; this does not permit Angular-based domain tests.

### Utilities and shared code

Context utilities are technical helpers local to the context. Keep helpers used only by one module inside that module unless their responsibility requires a different boundary. A feature-local helper must not hide external I/O or persistence.

`shared` is business-independent. A generic empty state can be shared UI; a business-specific inspector or business model stays in its context even if many features use it. Shared code imports no context code. Do not treat shared as a domain-model shared kernel. A future shared kernel needs an explicit decision explaining why independent models/translation are insufficient.

## Import allowlist

The table lists permitted **other modules**. Every module may use its own internals through direct relative imports. No circular file or module dependencies, including type-only cycles.

| Importing module                  | Allowed destinations                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| Application bootstrap/composition | Workspace shell public API; shared UI/util public APIs                                 |
| Workspace shell                   | Features, context UI, data-access, domain, context utilities, shared UI/util           |
| Feature                           | Context UI, its own private UI, data-access, domain, context utilities, shared UI/util |
| Context UI (including private UI) | Context UI, domain, context utilities, shared UI/util                                  |
| Data-access                       | Domain, context utilities, shared utilities                                            |
| Domain                            | Own domain internals only                                                              |
| Context utilities                 | Own internals, shared utilities                                                        |
| Shared UI                         | Other shared UI, shared utilities                                                      |
| Shared utilities                  | Own internals only                                                                     |

Additional restrictions:

- Private UI is accessible only from its owning feature and that feature's private UI. A shell, context UI, or sibling feature cannot consume it.
- UI cannot import feature, shell, or data-access modules. Data-access cannot import UI. Utilities cannot import domain or application workflows.
- Application composition cannot reach context stores or business rules directly. Enter through the shell's public API.
- The shell can route directly to a feature's public component; no extra per-feature shell is required. Application routes enter through the workspace shell entry. Features need no route unless the URL represents a meaningful navigable view/state.
- Appropriate external packages are allowed subject to responsibility restrictions. In particular, domain package imports are denied and known UI loading/navigation APIs are restricted.
- The same rules apply to static imports, lazy imports, type-only imports, and re-exports. Use string literals for module paths; computed imports and CommonJS dependencies are not supported in application source.

### Public entry points

Cross-module imports target the destination's `index.ts` (directory imports are preferred). Barrels export selected symbols explicitly; a public export never grants permission to an otherwise forbidden caller. Avoid wildcard re-exports and context-wide catch-all barrels.

Internal files import each other directly with relative paths. They do not import their own barrel. A path alias, if added, is only notation: it does not change the module boundary. External library entry points follow the library's own API, not our `index.ts` naming.

```typescript
// workspace/feat/search/search.ts: allowed
import { SearchResults } from "../../ui/search-results";
import { WorkspaceStore } from "../../data-access";

// workspace/shell/workspace-page/workspace-page.ts: allowed
import { Search } from "../../feat/search";
import { Editor } from "../../feat/editor";

// workspace/feat/search/search.ts: forbidden sibling feature
import { Editor } from "../editor";

// Forbidden even if WorkspaceStore is publicly exported: deep import
import { WorkspaceStore } from "../../data-access/workspace-store";
```

## State and provider lifetime

Use Angular signal-based services initially. No mandatory facade or additional state library.

- UI owns only local presentation/interaction state.
- A feature owns transient state specific to its workflow.
- Context-wide document, selection, and result state has one explicit owner in `data-access`; do not synchronize parallel writable copies between features.
- Provide workspace-wide services once at the workspace route/shell boundary. Features and UI must not re-provide them. Do not default workspace stores to `providedIn: 'root'`.
- Choose the composition boundary whose lifetime covers all workspace child views. Do not scope a store to a child page if navigation would accidentally reset it. Persistence after leaving the workspace is a separate explicit requirement.
- Any future multi-workspace design must explicitly isolate each workspace instance. Route-provider reuse must not accidentally share state between instances.
- Expose readonly signals and intention-revealing commands such as `selectElement(id)`. Readonly signals do not make nested objects immutable: expose readonly model shapes and replace affected values rather than mutating objects obtained from the store.
- Keep writable signals private. Avoid public generic patch/update-anything APIs.

Typical flow: **UI output → feature handler → state command → pure domain operation when rules are involved**. Local presentation interactions do not require this entire chain. Rules belong in domain functions; orchestration and state updates belong outside domain.

## Placement decision tree

1. Arranges multiple capabilities or child routes? **Shell**.
2. Connects user intent to an application use case/state command? **Feature**.
3. Owns shared reactive business state or touches external files/storage/workers? **Data-access**.
4. Defines business meaning, models, or pure rules? **Domain**.
5. Renders supplied data and emits intent? **UI**—feature-private unless intentionally reusable within the context; shared only if business-independent.
6. Technical helper? Keep it with its sole owning module; otherwise use context/shared **util** according to whether it knows the context.
7. Several answers? Split responsibilities only as needed. No answer? Request a decision rather than invent a new category.

## Tests, enforcement, and exceptions

Colocated tests can access their own module's implementation. Imports into other modules still follow the allowlist and public APIs. Cross-feature integration tests belong at the shell/composition boundary; tests have no blanket architectural exemption.

Read [frontend architecture enforcement](./frontend-architecture-enforcement.md) when changing checks, dependencies that affect checks, or CI, and when diagnosing a boundary error. That document distinguishes automated coverage from semantic obligations.

An exception requires human approval, a narrow explanation of the trade-off, explicit enforcement configuration, and a regression test. Agents must request that decision before changing the standard or its checks to accommodate an otherwise forbidden dependency.
