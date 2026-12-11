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
npm install
npm start
```

Open <http://localhost:4200>. The API defaults to `http://localhost:9999`, as specified by the development server in `schema/openapi.yaml`. You can change the API base URL from the form in the page footer. The browser stores that URL in localStorage, and stores the non-secret profile in sessionStorage, scoped to the API URL. Passwords are never stored. Authentication itself remains the backend's responsibility.

The API must permit credentialed cross-origin requests from the Angular origin if they are on different origins (including `Access-Control-Allow-Credentials: true`, an explicit allowed origin rather than `*`, supported methods and headers, and cookie settings suitable for the deployment). Use HTTPS for deployed credentials. Do not mix an HTTPS frontend with an HTTP backend.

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
    **/*.unit.spec.ts               isolated service / helper tests
    **/*.integration.spec.ts        browserless Angular component tests
schema/openapi.yaml                original OpenAPI 3.1 contract (unchanged)
scripts/                           deterministic OpenAPI type/metadata generator
e2e/                               Playwright tests and stateful API mock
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

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Health status |
| GET | `/products` | Product list |
| GET | `/products/search?q=...` | Search by name |
| GET | `/products/{id}` | Product detail |
| POST | `/user/register` | Register |
| POST | `/user/login` | Login |
| GET | `/user/logout` | Logout |
| PATCH | `/user` | Update username/password; UUID required |
| DELETE | `/user` | Delete account (204) |
| GET | `/cart` | Cart and owner |
| POST | `/cart` | Add `{product: UUID, quantity}` |
| PATCH | `/cart?index=...` | Update `{quantity}` |
| DELETE | `/cart?index=...` | Remove indexed item |
| DELETE | `/cart/clear` | Clear cart |

Quantities must be integers between 1 and 1000; account fields follow the original contract patterns. Empty 200/204 responses, API errors, offline states and documented 404 empty-list/cart responses are handled separately. There is no checkout, currency, or image download endpoint in the contract, so none was invented.

## Testing

| Test level | Tool | Browser? | What is tested |
| --- | --- | --- | --- |
| Unit | Vitest + Angular HttpTestingController | No | Pure helpers, HTTP verbs/paths/bodies, credential mode, validation, response and error handling |
| Component integration | Angular TestBed + Vitest + jsdom | **No** | Render actual Angular templates with explicit test data; check DOM, empty/error states, text, totals and emitted component events |
| End-to-end | Playwright | Yes (Chromium) | Full Angular app in a browser: navigation, search, product dialogs, authentication, sessions, cart and API failures |
| API smoke E2E | Playwright + Prism | Yes (Chromium) | Real HTTP exchange with the unmodified OpenAPI mock |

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
npx playwright show-report
```

Playwright launches the Angular server on 127.0.0.1:4200 and the Prism server on 127.0.0.1:4010 automatically. Make sure both ports are free (local runs can reuse a compatible existing server). The `stateful` project uses a per-test, typed Playwright route mock, with real browser UI interactions and recorded HTTP request bodies. It is intentionally separate from Prism, which cannot verify mutation persistence. The `prism` project tests health, products, and product detail against the actual OpenAPI mock. It does not claim to verify a live backend. The test mock extends the contract with 401 errors to exercise the original frontend's unauthorized behavior; the production contract itself is unchanged.

### Build and CI

```sh
npm run api:check
npm run typecheck
npm run build
```

The production output is `dist/marketplace/browser/`. CI runs strict Angular template and TypeScript compilation, verifies generated OpenAPI metadata, builds the application, runs unit and integration suites independently, then runs the browser tests and uploads the Playwright HTML/JUnit reports and failure screenshots/traces. Python, Selenium and the legacy vanilla JS tests are removed. Strict compilation replaces the old Python/JS lint gate.

## Migration validation and limitations

The source was refactored using the supplied ZIP (GitHub repository metadata was also accessible). The original API contract and CSS were retained; CSS only has additional Angular host layout rules. The original test scenarios were redistributed by responsibility instead of porting Selenium into the integration suite.

The authoring environment had Node 22.16.0 (below Angular 22's supported minimum), TypeScript 5.8.3, and no access to the npm registry (DNS `EAI_AGAIN`). Therefore it was not possible to install the Angular dependencies, generate a real npm lockfile, compile Angular templates, launch the app, or run Vitest/Playwright here. The generated source and offline pure-helper checks were verified separately; see `VALIDATION.md`. Do not interpret that as a passing Angular build or passing test suites.

After the first successful `npm install` on a compatible machine, commit the generated `package-lock.json`; subsequent CI runs use `npm ci` when that file exists. No fabricated lockfile is provided. Run the above build and all three test layers before submission.
