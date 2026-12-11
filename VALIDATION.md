# Validation report — frontend security preparation

The supplied repository snapshot was the starting point. The project owner reported that all tests passed before these security changes. That historical result does not certify the new code.

| Check                                                                   | Result                                                                                                                                                                                       |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Original OpenAPI contract, generated schema TypeScript and npm lockfile | PASS — byte-for-byte unchanged from the supplied ZIP                                                                                                                                         |
| Dependency-free Node header tests (`npm run test:security:headers`)     | PASS — 2 tests                                                                                                                                                                               |
| Pure TypeScript API-policy compilation                                  | PASS — TypeScript 5.8.3, strict mode                                                                                                                                                         |
| Offline policy assertions                                               | PASS — 30 assertions for origin allowlist, HTTPS, URL rejection and mutation classification                                                                                                  |
| TypeScript parsing                                                      | PASS — 26 source files, no syntax diagnostics (not full typechecking)                                                                                                                        |
| JSON/YAML parsing and new Node script syntax                            | PASS                                                                                                                                                                                         |
| Real HTTP static-server smoke probe                                     | PASS — local/production CSP profiles, security headers, MIME and method handling (temporary static HTML, not Angular build)                                                                  |
| Real HTTP test-API smoke probe                                          | PASS — allowed/denied OPTIONS, login with marker, missing marker rejection, denied origin/simple logout, session cookie attributes and revocation/clearing (direct HTTP client, not browser) |
| Dependency installation                                                 | BLOCKED — `npm ci --offline` returned ENOTCACHED; registry unavailable in the sandbox; local Node 22.16.0 is below Angular 22's minimum                                                      |
| Independent Chromium probe                                              | BLOCKED — system Chromium rejected localhost navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`                                                                                                  |
| Angular build / full typechecking                                       | NOT RUN — dependencies unavailable                                                                                                                                                           |
| Vitest unit and browserless integration suites                          | NOT RUN — dependencies unavailable                                                                                                                                                           |
| Playwright stateful, Prism and security projects                        | NOT RUN — dependencies unavailable; browser sandbox restriction also encountered                                                                                                             |

The new security tests are included and enabled in CI. The direct HTTP checks validate the server/header fixture itself, not browser enforcement or Angular rendering. Only the real API and real deployment can establish that production cookies, origin checks, authorization and CSRF validation are enforced.

OpenAPI SHA-256: `3361edf3822afd04ed4891454394e3e878f31e268e7b0fa18ed9d61949c0136d`.

The provided lockfile was retained. No dependency versions were changed or fabricated.

## Re-run on your local machine

```sh
npm ci
npm run test:security:headers
npm run api:check
npm run typecheck
npm run build
npm run test:unit
npm run test:integration
npx playwright install chromium
npm run test:e2e:security
npm run test:e2e
```

See `SECURITY.md` for backend and deployment coordination. Keep ports 4200, 4010, 4011 and 4012 free for E2E testing. A successful local test run against the fixture is not a security certification of your real backend.

---

## Historical migration validation (before the security changes)

Validation performed in the authoring sandbox on 11 December 2026.

| Check                                                | Result                                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| OpenAPI contract SHA-256 comparison                  | PASS — identical to uploaded repository                                                                           |
| Generated TypeScript models/operation metadata       | PASS — deterministic generator output equals checked-in file using the original YAML parsed into JSON with PyYAML |
| Pure TypeScript model/helper/fixture compilation     | PASS — local TypeScript 5.8.3, strict mode                                                                        |
| Offline Node assertions on compiled helper functions | PASS — 23 assertions (quantity bounds, sorting, subtotal, price formatting, stock, URL normalization, patterns)   |
| TypeScript source parsing                            | PASS — local TypeScript 5.8.3 parser, no syntax diagnostics                                                       |
| JSON and YAML parsing                                | PASS                                                                                                              |
| Dependency installation                              | BLOCKED — npm registry DNS EAI_AGAIN; offline retry ENOTCACHED                                                    |
| Angular build                                        | NOT RUN — local Angular CLI unavailable (`ng: not found`)                                                         |
| Angular unit tests                                   | NOT RUN — local Angular CLI unavailable (`ng: not found`)                                                         |
| Angular component integration tests                  | NOT RUN — local Angular CLI unavailable (`ng: not found`)                                                         |
| Playwright E2E tests                                 | NOT RUN — npm Playwright Test unavailable (system `playwright` command is not Playwright Test)                    |

The sandbox's Node version is 22.16.0, below Angular 22's official supported minimum of 22.22.3. No real npm lockfile could be resolved, so the first install uses `npm install`. The project owner subsequently installed dependencies and committed the real `package-lock.json`, included in the newly supplied ZIP. The offline checks do not prove Angular template compilation, framework behavior, or browser compatibility.

Original and migrated OpenAPI SHA-256: `3361edf3822afd04ed4891454394e3e878f31e268e7b0fa18ed9d61949c0136d`.

### Historical verification commands

```sh
npm install
npm run api:check
npm run typecheck
npm run build
npm run test:unit
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

### Historical follow-up: product detail dialog click fix

The user's Playwright HTML report records 20 passed and 1 failed (21 total, 14.8 s) on the original migration. The failing test was `detail add selected quantity and clear cart`: the cart badge remained at zero. The report's trace is referenced externally and was not supplied with the saved HTML.

Root cause identified by source inspection: the dialog's `(click)` expression returned `false` on descendant clicks, causing Angular to cancel their default action, including form submission. The replacement `onDialogClick` method returns `void` and preserves backdrop closing. Six new browserless parent-template regression cases cover a valid quantity click, four invalid quantities, and dialog surface versus child clicks. The original E2E suite, dependencies and API contract are unchanged.

The corrected suites were not executed in the original authoring sandbox. The project owner subsequently reported that all tests passed locally after the fix; the 20/21 report applies to the pre-fix version only.
