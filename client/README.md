# Sfera Explorer client

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Architecture

Read the [frontend architecture standard](../docs/agents/frontend-architecture.md)
before adding code. It defines module placement, feature/UI responsibilities,
allowed imports, public barrels, and state ownership. The
[enforcement guide](../docs/agents/frontend-architecture-enforcement.md) explains
Sheriff, supplementary checks, and CI coverage.

## Code scaffolding

Choose the destination module using the architecture standard before generating code.
Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

Tests use [Vitest](https://vitest.dev/) in headless Chromium through Playwright.
Lyne's form-associated web components need real browser APIs that jsdom does not
implement.

Install Chromium once after installing npm dependencies (and again after upgrading
Playwright):

```bash
npx playwright install chromium
```

On Linux, use `npx playwright install --with-deps chromium` to also install system
libraries; this may require administrator privileges. CI installs these automatically.

Then run the tests:

```bash
npm test
```

## Quality checks

Run these commands from `client/`:

```bash
npm ci
npx playwright install chromium
npm run lint
npm run test:architecture
npm run format:check
npm test -- --watch=false
npm run build -- --configuration production --base-href /sfex/
```

Linting enforces architectural boundaries with Sheriff and supplementary source
checks, alongside Angular ESLint's TypeScript, template, and accessibility rules.
ESLint warnings fail the check. Formatting uses Prettier; run `npm run format` to
fix formatting.

## GitHub Pages deployment

The workflow in `../.github/workflows/deploy-client.yml` runs linting, architecture
verification, formatting checks, unit tests, and a production build on pull requests
and every push to `main`. Deployment only runs if all checks succeed. You can also
run the workflow manually; only `main` can deploy.

One-time repository setup: in **Settings → Pages → Build and deployment**, set
**Source** to **GitHub Actions**. The workflow uses the built-in `GITHUB_TOKEN`;
no personal access token or `gh-pages` branch is needed.

The deployed site is <https://smallTrogdor.github.io/sfex/>. The build uses
`/sfex/` as its base URL and publishes `dist/sfex-client/browser/`.

The app keeps Angular's normal path-based routing. GitHub Pages does not provide
an SPA fallback, so direct visits or refreshes on future nested routes will
return 404 unless a separate solution is added.

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
