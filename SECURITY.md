# Frontend security and backend integration

The frontend is prepared for browser-enforced and server-enforced web security. The OpenAPI YAML, its generated types and existing HTTP methods/paths/bodies are unchanged. The additional CSRF header and cookie/CORS requirements are an **integration agreement** for the backend, not a claim that the current backend already implements them. This repository does not contain the production API.

## Responsibility matrix

| Feature   | Frontend / frontend hosting                                                                                                                                          | API backend / deployment                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| SOP       | Browser enforcement; no cross-origin DOM access, JSONP, `document.domain` or `no-cors` workaround; exact API destination allowlist                                   | Do not weaken browser isolation; authorize every request independently                                                                        |
| CORS      | Angular Fetch HttpClient uses `mode: cors`; credentials only for account/cart requests                                                                               | Explicit allowed origins; credentials, methods and headers; correct responses including errors                                                |
| XSS       | Angular interpolation and AOT, no unsafe HTML rendering or sanitizer bypass; input validation; strict CSP and Trusted Types on served build                          | Validate inputs, return JSON with correct content type, authorize actions; do not rely on client validation                                   |
| CSRF      | `X-CSRF-Protection: 1` for every state change, including login, registration and legacy GET logout; same-origin optional `X-XSRF-TOKEN` cookie-to-header integration | **Require and validate** the custom header and trusted request origin; validate session-bound XSRF token if issued; protect all state changes |
| Cookies   | Browser-managed session cookies via credentialed Fetch; no JS access to authentication cookies; no passwords or session secrets in Web Storage                       | Issue secure session cookies, rotate/revoke sessions, expire cookies on logout, authorize based on session                                    |
| Preflight | Browser generates OPTIONS when necessary; no manually sent OPTIONS, no manually forged Origin/Cookie headers                                                         | Answer OPTIONS before authentication; allow only trusted origins, exact methods and headers                                                   |
| CSP       | Production build compatible with strict HTTP CSP; secure static host and Nginx header example included                                                               | Serve frontend over HTTPS with headers on HTML responses; configure actual API and proxy; API may have separate security headers              |

## 1. Trusted API endpoints and HTTPS

The previous unrestricted footer API URL was a trust-boundary issue: a malicious or mistakenly configured URL could receive a username/password. `src/app/security/api-policy.ts` now validates the canonical, absolute base URL in both the UI and the service, including saved values in localStorage. Unapproved persisted values are removed. A rejected edit does not replace the previously approved endpoint. Redirects are rejected (`redirect: 'error'`), rather than following an HTTP redirect with a credential-bearing request.

- When the frontend is opened over HTTP on loopback (`localhost`, `127.0.0.1`, `::1`), its default remains `http://localhost:9999` from the OpenAPI contract. Approved local API bases are `http://localhost:9999`, `http://127.0.0.1:9999`, `http://127.0.0.1:4010` (Prism), `http://127.0.0.1:4011` (test-only fixture), and the frontend's own absolute origin plus `/api`.
- When deployed over HTTPS, the default is the frontend origin plus `/api`. This requires a reverse proxy or other hosting configuration that forwards `/api/...` to the real API and strips the `/api` prefix as needed. This frontend repository does not implement that reverse proxy. Alternatively, configure and then explicitly select a trusted HTTPS API origin. The production external-origin allowlist starts empty.
- The HTTPS server entries `https://marketplace.com` and `https://staging.marketplace.com` come from the supplied contract. **Their ownership is unverified, so they are not on the active allowlist.** To deploy to a separate HTTPS API, add exact team-controlled origins to `HTTPS_API_BASES` in `api-policy.ts` and to `connect` in `deployment/security-headers.mjs`; regenerate or update `deployment/nginx-security.conf` and adjust the policy tests. Do not edit the contract unilaterally. The default production CSP permits only same-origin connections.
- Production HTTP frontend origins are refused; loopback HTTP is the development-only exception. Arbitrary schemes, userinfo, query strings, fragments, unapproved ports and paths are refused. Do not add a wildcard or a user-controlled allowlist. HTTPS production policy excludes local APIs.

A same-origin HTTPS frontend + `/api` reverse proxy is recommended. It avoids cross-origin CORS configuration and third-party cookie problems, but does not eliminate the need for CSRF checks. To demonstrate CORS/preflight for the assignment, use the direct development API on a different port, as in section 2.

## 2. CORS and automatic preflight

For `http://localhost:4200` → `http://localhost:9999`, origins differ by port. For the HTTPS production deployment, use the exact frontend origin (scheme, host, port). Choose an allowlist server-side and return one matching origin, never a wildcard for credentialed requests. The following is an illustrative preflight exchange for login; the browser sends it, not Angular manually:

```http
OPTIONS /user/login HTTP/1.1
Origin: http://localhost:4200
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type,x-csrf-protection
```

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:4200
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, X-CSRF-Protection, X-XSRF-TOKEN
Access-Control-Max-Age: 600
Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers
```

The API must also return `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials` on applicable actual responses, including 401/403/404/500, and use `Vary: Origin` where the allowed origin varies. Reject untrusted origins, including `null`; do not reflect arbitrary Origin values or allow broad subdomain patterns. No credentials are sent on the browser's preflight; do not require authentication or a CSRF header on OPTIONS. Check requested methods and headers against an allowlist. No preflight is required for an ordinary safelisted public GET; the browser may cache successful preflights. CORS does not stop all cross-origin requests from reaching the server, so server-side authorization and CSRF validation are still required.

The frontend uses `credentials: 'include'` / `withCredentials: true` for account operations and the cart. Health and public product reads use `credentials: 'omit'`. It never uses `mode: 'no-cors'`, sends an `Access-Control-Allow-*` response header, or reads `Set-Cookie` from JavaScript. Angular does not need `Access-Control-Expose-Headers: Set-Cookie` (browsers prohibit exposing it). Network, CORS and blocked-redirect errors are deliberately handled without attempting an insecure fallback.

## 3. CSRF request protocol

This version uses OWASP's custom-header approach for an AJAX/API application: send `X-CSRF-Protection: 1` on POST/PATCH/DELETE (and any other non-safe method) plus the existing contract's `GET /user/logout`. This is a fixed **marker**, not a secret CSRF token. Browser cross-origin JavaScript cannot add this non-safelisted header without a successful preflight. HTML forms, images and links cannot add it. The security depends on the real API rejecting the request before changing state if the marker is missing/incorrect or the source origin is not approved.

Required API middleware, applied **before every state-changing handler**, including authentication endpoints:

1. Handle OPTIONS separately according to section 2. Do not require a session for preflight.
2. Require `X-CSRF-Protection` exactly `1`; reject missing/incorrect values with 403, including GET logout. Reject unexpected content types for JSON endpoints and disable unsafe method override mechanisms.
3. Validate `Origin` against the exact trusted frontend origin(s). For same-origin GET logout, browsers may omit Origin: validate the exact origin of `Referer` (the frontend uses `strict-origin`), and use `Sec-Fetch-Site: same-origin` as additional context if available. Reject missing/unverifiable source information rather than permitting arbitrary requests; account for the actual public origin when behind a trusted reverse proxy. Do not trust unvalidated forwarded headers. Do not permit `Origin: null`.
4. Check the authenticated session and resource ownership/authorization for operations that require login. Login/registration also need the CSRF marker and origin check; login CSRF is real. Never authorize from a user UUID supplied by the UI alone.
5. Return the relevant CORS headers on errors and `Cache-Control: no-store` on sensitive/session-changing responses. Never log passwords, cookies or CSRF tokens.

For **same-origin** deployments, the frontend also supports Angular's standard token cookie. If the API issues a separate JS-readable `XSRF-TOKEN` cookie, Angular's token extractor is used to copy its current value into `X-XSRF-TOKEN` on protected requests, explicitly including the legacy GET logout. The API must generate an unpredictable token bound to the session (e.g. a signed double-submit token or synchronizer token), validate it on every protected operation, and rotate it appropriately. The marker is sent whether or not a token cookie exists; if your API requires tokens it must reject missing or invalid tokens. The authentication cookie must remain HttpOnly. Never use the authentication/session ID itself as an XSRF token.

A frontend-origin XSRF cookie is **never forwarded to a cross-origin API by the adapter**. For direct cross-origin deployment, the custom-header + exact CORS/origin-validation protocol is the implemented CSRF approach. If the backend additionally mandates session-bound tokens cross-origin, agree on a token bootstrap endpoint or explicitly exposed token response header and a rotation protocol before implementing that extension; the existing YAML defines neither. No token endpoint or response was invented. SameSite is defense in depth, not a substitute for checking every protected action.

`GET /user/logout` is retained to respect the supplied OpenAPI. It is an exception to safe GET semantics: the backend must treat it as state-changing and reject unprotected requests. Prefer changing it to POST (or DELETE) in a future jointly versioned contract. Do not change only the frontend method.

## 4. Session cookie requirements

The frontend cannot set or inspect HttpOnly attributes, and JavaScript cannot override `Secure`, `SameSite` or browser third-party cookie policy. The backend must issue the actual session cookie in an HTTP response. Suggested production example (opaque, random session ID, HTTPS, host-only):

```http
Set-Cookie: __Host-marketplace_session=<opaque-session-id>; Path=/; Secure; HttpOnly; SameSite=Lax
Cache-Control: no-store
```

Use `SameSite=Strict` if compatible with your navigation and authentication flows; use `SameSite=Lax` for same-site applications when necessary. Distinct ports are different origins but can still be same-site. For a truly cross-site API, `SameSite=None; Secure` is needed to permit cross-site cookie transmission, but browser third-party cookie restrictions may still block it. Prefer same-origin or same-site HTTPS instead. Omit `Domain` for host-only isolation; `__Host-` requires `Secure`, `Path=/` and no `Domain`. Cookies are not isolated by port. Choose a short server-enforced idle/absolute expiration and rotate session IDs after login or privilege change; invalidate the session on logout and deletion.

Example cookie clearing (matching the original name/path/domain):

```http
Set-Cookie: __Host-marketplace_session=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0
Cache-Control: no-store
```

For an optional same-origin CSRF token, a separate JS-readable cookie is intentional:

```http
Set-Cookie: XSRF-TOKEN=<signed-session-bound-token>; Path=/; Secure; SameSite=Lax
```

It must **not** be HttpOnly if JavaScript needs to read it. It is not a session/authentication cookie. HTTP development on loopback may require a separate unprefixed cookie without Secure; never reuse that relaxed profile in production. The real HTTP E2E fixture intentionally uses a development cookie and does not claim to verify production TLS/cookie enforcement.

The frontend retains only the selected approved API URL in localStorage and the non-secret UUID/username display cache in sessionStorage. The latter is not proof of login; it is untrusted UI state, scoped to the API URL, cleared on logout/401, and never an auth token. The contract does not include a dedicated session introspection endpoint; an empty-cart 404 can leave cached display data until the API rejects a protected request. The API must check the actual session on every protected operation. Prefer returning 401 for unauthenticated requests and a usable owner profile for authenticated sessions when the backend contract is updated. Passwords are cleared from forms and never persisted by the application.

## 5. XSS, CSP and frontend hosting

Angular templates render untrusted names, usernames, search text, errors and product fields using text interpolation rather than HTML insertion. No direct HTML injection, dynamic template compilation, `eval`, `document.write`, JSONP or `bypassSecurityTrust*` calls are used. API URL and contract identifiers are validated; `encodeURIComponent` is used for query/path parameters. Server-side validation remains necessary.

Production uses AOT and disables critical CSS/font inlining. The only component-local styles were moved to the global external stylesheet. No `unsafe-inline`, `unsafe-eval`, wildcard source or Angular unsafe Trusted Types policy is needed. The header includes `default-src 'none'`, restricted scripts/styles/connect sources, `base-uri 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'none'`, and Trusted Types enforcement (`angular`, `angular#bundler`). Angular submits forms via events and HttpClient, not browser form navigation. Additional headers prevent MIME sniffing and framing and restrict referrer/permissions. Trusted Types is enforced in supporting browsers; ordinary Angular escaping and CSP still matter in other browsers.

```sh
npm ci
npm run start:secure        # build production bundle + local CSP-enabled preview, no HMR
# open http://127.0.0.1:4200, or use http://localhost:4200 if your backend allows that origin
```

`npm start` remains Angular's hot-reload development server and **does not serve the strict production CSP**. Use the secure preview when demonstrating/testing the security features. The local CSP includes the approved loopback endpoints for the real local API, Prism and security test fixture. It is not the deployment policy.

For production, `npm run build` creates `dist/marketplace/browser/`. The `deployment/nginx-security.conf` snippet provides the production headers, including HSTS for an HTTPS frontend host. Include it in the server/location serving the app, configure TLS and your actual `/api` proxy or explicit API origin, and ensure child locations do not override the headers. Alternatively `npm run serve:secure` serves the build with production headers on loopback, for use behind a trusted HTTPS reverse proxy. The provided static server has no API, TLS termination or `/api` proxy; deploying the build alone to another static host will not automatically set HTTP headers. Configure equivalent headers at that host. `frame-ancestors` in particular needs an HTTP response header rather than a CSP meta tag. Do not duplicate incompatible CSP policies.

## 6. Verification

```sh
npm run test:security:headers   # dependency-free Node tests for policy and deployment header consistency
npm run api:check
npm run typecheck
npm run test:unit              # trust boundary, credential and CSRF request options
npm run test:integration       # jsdom: malicious product markup stays text; saved URL is rejected
npx playwright install chromium
npm run test:e2e:security       # real browser: CSP, Trusted Types, cookie visibility, SOP, CORS and preflight
npm run test:e2e               # existing stateful, Prism and new security projects
```

All Playwright projects now launch the **production build with the local CSP profile**. Keep ports 4200, 4010 (Prism), 4011 (test API) and 4012 (untrusted origin fixture) available. The security project uses a small loopback-only HTTP test API, not the real backend and not Playwright route interception for the CORS/cookie checks. It asserts the actual OPTIONS and request order, preflight without cookies, allowed-origin credentialed login, HttpOnly/SameSite behavior, uncredentialed public reads, denied preflight and rejected simple logout, SOP iframe denial, and legitimate cookie clearing. The separate XSS/CSP test uses the existing route mock to deliver intentionally malicious product strings and test DOM rendering, Trusted Types and CSP blocking. Neither fixture is a production API. The test-only cookie intentionally lacks Secure because it uses HTTP; verify real cookie flags and TLS in the actual deployment.

To inspect with DevTools: Network → select the login OPTIONS and POST; check Origin, Access-Control-Allow-Origin, Access-Control-Allow-Credentials, Access-Control-Allow-Headers and X-CSRF-Protection. Application → Cookies shows HttpOnly, Secure and SameSite on backend-issued cookies. Network → HTML document → response headers shows CSP. Use a disposable account and a local test backend. Test denied origins, missing marker, invalid token if supported, expired/revoked sessions and ownership checks against the real backend before claiming end-to-end security.

References: [Angular Security](https://angular.dev/best-practices/security), [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [MDN Secure Cookie Configuration](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies).
