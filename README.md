![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/SH4DOW4RE/coord-front-back-frontend/ci.yaml?style=for-the-badge&logo=github)

# MyMarketplace — Angular frontend

A small clothing marketplace frontend for the front/back coordination assignment. It preserves the original shop, cart, account, visual design and API contract, but uses Angular standalone components, TypeScript, signals, and Angular HttpClient instead of manually manipulating the DOM.

## Technology

- Angular 22.3.3; Angular CLI/build 22.3.1 (stable releases checked on 11 December 2026).
- TypeScript 6.0.3 (Angular 22 supports TypeScript >=6.0 <6.1).
- Node.js 24 LTS (24.15.0 or newer in the 24.x line); Angular also supports Node 22.22.3+ and 26.x.
- Vitest 5.1.2, Angular TestBed and jsdom for unit/component integration testing.
- Playwright 1.65.2 for end-to-end testing; Chromium; Prism 5 for an OpenAPI mock.

See the [Angular version compatibility table](https://angular.dev/reference/versions), [Angular testing guide](https://angular.dev/guide/testing), and [Playwright docs](https://playwright.dev/docs/intro).

## Getting started

```sh
nvm install 24       # if you use nvm
nvm use 24
npm ci
npm start
```

Open <http://localhost:4200>. On loopback HTTP the API defaults to `http://localhost:9999`, as specified by `schema/openapi.yaml`. The footer allows only approved API destinations; arbitrary URLs and unsafe persisted values are rejected. The browser stores the approved URL in localStorage and a non-secret profile display cache in sessionStorage. Passwords and session tokens are never persisted by the frontend.

For a security-enabled demonstration (production build, strict CSP HTTP headers, no hot reload):

```sh
npm run start:secure
```

See [SECURITY.md](SECURITY.md) for the SOP, CORS, XSS, CSRF, cookie, preflight and CSP integration protocol, required backend headers and HTTPS deployment. `npm start` is still the development server and does not apply the strict production CSP. Production defaults to the frontend origin's `/api` path (requires a deployment reverse proxy), or a separately configured approved HTTPS API. The contract's example HTTPS endpoints are not automatically trusted; add only verified team-controlled hosts if using cross-origin production deployment.

To explore the UI without a backend, open another terminal:

```sh
npm run mock:api
```

Set the footer API URL to `http://127.0.0.1:4010`. Prism simulates the OpenAPI responses; it is **stateless**, so login, account changes and cart changes do not persist like a real service. The stateful Playwright mock is only used during E2E tests.

## Architecture

```text
src/
  main.ts                          Angular bootstrap / HttpClient provider
  styles.css                       original responsive styling
  app/
    app.component.{ts,html}         navigation, session and asynchronous orchestration
    api/
      marketplace-api.service.ts    typed HttpClient adapter and HTTP error handling
      schema.generated.ts           generated types, operations and constraints
      models.ts                     convenient model type aliases
    shop/                           catalog, product card and detail components
    cart/                           cart rendering, quantities and index-based intents
    account/                        authentication and account forms
    shared/                         pure formatting, validation and test fixtures
    security/                       trusted API origins and CSRF request policy
    **/*.unit.spec.ts               isolated service / helper tests
    **/*.integration.spec.ts        browserless Angular component tests
schema/openapi.yaml                original OpenAPI 3.1 contract (unchanged)
scripts/                           OpenAPI generator, secure static server and header tests
deployment/                        production CSP and Nginx header example
e2e/                               Playwright tests, stateful mock and real HTTP security fixture
playwright.config.ts               Chromium configuration, web servers, reports
.github/workflows/ci.yaml           build, unit, integration and E2E jobs
```

The presentational components accept typed inputs and emit typed outputs. Angular templates handle DOM rendering, event binding and the `@if`/`@for` control flow. The root coordinates async operations through an injectable API service; signals keep component state in sync. Request counters prevent stale search, cart and detail responses from overwriting newer results. There is intentionally no Angular Router because the original navigation switches views on one page, and there are no separate URL routes to preserve.

## API contract

`schema/openapi.yaml` remains the source of truth. A small project-specific generator reads that exact YAML and creates `src/app/api/schema.generated.ts`. It supports the schema constructs actually used here (references, objects, arrays, enums, primitive types and `allOf`) and generates operation method/path/status metadata and common validation constraints. This is not a general-purpose OpenAPI compiler or a runtime schema validator. The API adapter uses the generated operations and schema types, and URL-encodes search and path parameters. The original `PoductModel_Quantified` schema spelling is retained.

```sh
npm run api:generate    # regenerate after an agreed contract change
npm run api:check       # fail if generated source is out of sync
```

| Method | Path                     | Purpose                                 |
| ------ | ------------------------ | --------------------------------------- |
| GET    | `/health`                | Health status                           |
| GET    | `/products`              | Product list                            |
| GET    | `/products/search?q=...` | Search by name                          |
| GET    | `/products/{id}`         | Product detail                          |
| POST   | `/user/register`         | Register                                |
| POST   | `/user/login`            | Login                                   |
| GET    | `/user/logout`           | Logout                                  |
| PATCH  | `/user`                  | Update username/password; UUID required |
| DELETE | `/user`                  | Delete account (204)                    |
| GET    | `/cart`                  | Cart and owner                          |
| POST   | `/cart`                  | Add `{product: UUID, quantity}`         |
| PATCH  | `/cart?index=...`        | Update `{quantity}`                     |
| DELETE | `/cart?index=...`        | Remove indexed item                     |
| DELETE | `/cart/clear`            | Clear cart                              |

Quantities must be integers between 1 and 1000; account fields follow the original contract patterns. Empty 200/204 responses, API errors, offline states and documented 404 empty-list/cart responses are handled separately. There is no checkout, currency, or image download endpoint in the contract, so none was invented.

## Testing

| Test level            | Tool                                   | Browser?       | What is tested                                                                                                                    |
| --------------------- | -------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Unit                  | Vitest + Angular HttpTestingController | No             | Pure helpers, HTTP verbs/paths/bodies, credential mode, validation, response and error handling                                   |
| Component integration | Angular TestBed + Vitest + jsdom       | **No**         | Render actual Angular templates with explicit test data; check DOM, empty/error states, text, totals and emitted component events |
| End-to-end            | Playwright                             | Yes (Chromium) | Full Angular app in a browser: navigation, search, product dialogs, authentication, sessions, cart and API failures               |
| API smoke E2E         | Playwright + Prism                     | Yes (Chromium) | Real HTTP exchange with the unmodified OpenAPI mock                                                                               |
| Security headers      | Node test runner                       | No             | CSP policies and deployment configuration consistency                                                                             |
| Browser security E2E  | Playwright + local HTTP fixture        | Yes (Chromium) | SOP, CORS, preflight, CSRF, cookie handling, CSP, Trusted Types and XSS rendering                                                 |

### Unit and integration (no browser installation or server needed)

```sh
npm run test:unit
npm run test:integration
npm test                    # both suites in one command
```

The integration tests render component fixtures using `TestBed.createComponent`, provide inputs through `fixture.componentRef.setInput`, call `fixture.detectChanges()` and assert on `fixture.nativeElement`. They exercise real component templates (including nested product cards) and output events. Neither Selenium nor Playwright is involved in this layer. jsdom is a DOM emulator running in Node.js; it does not measure CSS layout or browser rendering pixels. Those behaviors belong to browser tests.

### Browser E2E

```sh
npx playwright install chromium
# Linux CI / fresh Linux machine if system browser libraries are missing:
# npx playwright install --with-deps chromium
npm run test:e2e
npm run test:e2e -- --project=stateful
npm run test:e2e:prism
npm run test:e2e:security
npx playwright show-report
```

Playwright now builds and launches the **CSP-enabled production application** on 127.0.0.1:4200, starts Prism on 127.0.0.1:4010, and starts the test-only security fixture on ports 4011 and 4012. Keep these ports free; the CSP frontend and security fixture are never reused from an existing process. The `stateful` project uses a per-test, typed Playwright route mock. The `prism` project verifies the unchanged contract. The `security` project verifies actual browser HTTP behavior against a local fixture as well as XSS/CSP checks. None of these mocks certifies the real backend's security; see [SECURITY.md](SECURITY.md).

### Build and CI

```sh
npm run test:security:headers
npm run api:check
npm run typecheck
npm run build
```

The production output is `dist/marketplace/browser/`. Apply the headers in `deployment/nginx-security.conf` (or equivalent HTTPS frontend hosting configuration); alternatively use `npm run serve:secure` behind a trusted HTTPS proxy. CI runs strict Angular template and TypeScript compilation, verifies generated OpenAPI metadata, builds the application, runs unit and integration suites independently, then runs the browser tests and uploads the Playwright HTML/JUnit reports and failure screenshots/traces. Python, Selenium and the legacy vanilla JS tests are removed. Strict compilation replaces the old Python/JS lint gate.

## Validation and limitations

The original Angular refactor and subsequent dialog fix were verified locally by the project owner: all tests passed before the security changes. The supplied repository includes the generated `package-lock.json`; dependencies and the OpenAPI contract are unchanged. The security changes include new and updated tests. See [VALIDATION.md](VALIDATION.md) for what could be verified in the authoring sandbox; run the full suite on supported Node.js before submission.

The frontend is prepared to use the required security controls, but the actual backend must still validate CSRF and origins, enforce authentication/authorization, issue secure cookies and answer preflights. The production frontend hosting must serve CSP and HTTPS. See [SECURITY.md](SECURITY.md) for the exact coordination requirements.
