# Migration validation

Validation performed in the authoring sandbox on 11 December 2026.

| Check | Result |
| --- | --- |
| OpenAPI contract SHA-256 comparison | PASS — identical to uploaded repository |
| Generated TypeScript models/operation metadata | PASS — deterministic generator output equals checked-in file using the original YAML parsed into JSON with PyYAML |
| Pure TypeScript model/helper/fixture compilation | PASS — local TypeScript 5.8.3, strict mode |
| Offline Node assertions on compiled helper functions | PASS — 23 assertions (quantity bounds, sorting, subtotal, price formatting, stock, URL normalization, patterns) |
| TypeScript source parsing | PASS — local TypeScript 5.8.3 parser, no syntax diagnostics |
| JSON and YAML parsing | PASS |
| Dependency installation | BLOCKED — npm registry DNS EAI_AGAIN; offline retry ENOTCACHED |
| Angular build | NOT RUN — local Angular CLI unavailable (`ng: not found`) |
| Angular unit tests | NOT RUN — local Angular CLI unavailable (`ng: not found`) |
| Angular component integration tests | NOT RUN — local Angular CLI unavailable (`ng: not found`) |
| Playwright E2E tests | NOT RUN — npm Playwright Test unavailable (system `playwright` command is not Playwright Test) |

The sandbox's Node version is 22.16.0, below Angular 22's official supported minimum of 22.22.3. No real npm lockfile could be resolved, so the first install uses `npm install`. Run on supported Node 24 (24.15.0 or newer), then commit the generated `package-lock.json`. The offline checks do not prove Angular template compilation, framework behavior, or browser compatibility.

Original and migrated OpenAPI SHA-256: `3361edf3822afd04ed4891454394e3e878f31e268e7b0fa18ed9d61949c0136d`.

## Verification on a supported machine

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

## Follow-up: product detail dialog click fix

The user's Playwright HTML report records 20 passed and 1 failed (21 total, 14.8 s) on the original migration. The failing test was `detail add selected quantity and clear cart`: the cart badge remained at zero. The report's trace is referenced externally and was not supplied with the saved HTML.

Root cause identified by source inspection: the dialog's `(click)` expression returned `false` on descendant clicks, causing Angular to cancel their default action, including form submission. The replacement `onDialogClick` method returns `void` and preserves backdrop closing. Six new browserless parent-template regression cases cover a valid quantity click, four invalid quantities, and dialog surface versus child clicks. The original E2E suite, dependencies and API contract are unchanged.

The corrected Angular integration and Playwright suites have **not** been executed in the authoring sandbox. Re-run them on the supported local Node/npm environment. The 20/21 result applies to the pre-fix version only.
