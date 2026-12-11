import { contractConstraints } from '../api/schema.generated';
import { normalizeUrl } from '../shared/format';

// Keep these in sync with deployment/security-headers.mjs and SECURITY.md.
// Add exact, team-controlled HTTPS API origins here only after verifying ownership.
// The contract's marketplace.com examples are not automatically trusted.
export const HTTPS_API_BASES: readonly string[] = ['https://coord-back.shadoweb.fr'];
export const LOCAL_API_BASES = [
    contractConstraints.developmentUrl,
    'http://127.0.0.1:9999',
    'http://127.0.0.1:4010',
    'http://127.0.0.1:4011',
] as const;
export const CSRF_HEADER = 'X-CSRF-Protection';
export const CSRF_HEADER_VALUE = '1';
export const XSRF_HEADER = 'X-XSRF-TOKEN';

function isLocalHttp(origin: string): boolean {
    const url = new URL(origin);
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

export function defaultApiUrl(pageOrigin: string): string {
    return isLocalHttp(pageOrigin)
        ? contractConstraints.developmentUrl
        : 'https://coord-back.shadoweb.fr';
}

/** Never send credentials to a URL chosen solely by localStorage or form input. */
export function trustedApiBase(value: string, pageOrigin: string): string {
    if (!isLocalHttp(pageOrigin) && new URL(pageOrigin).protocol !== 'https:') {
        throw new Error('The frontend must use HTTPS outside local development.');
    }
    const base = normalizeUrl(value);
    const allowed: readonly string[] = isLocalHttp(pageOrigin)
        ? [...HTTPS_API_BASES, ...LOCAL_API_BASES, `${pageOrigin}/api`]
        : [
              ...HTTPS_API_BASES,
              ...(new URL(pageOrigin).protocol === 'https:' ? [`${pageOrigin}/api`] : []),
          ];
    if (!allowed.includes(base))
        throw new Error(
            'API server is not approved. Use an allowed HTTPS endpoint, or an approved local development endpoint.',
        );
    return base;
}

/** Logout changes server state even though the unchanged OpenAPI uses GET. */
export function requiresCsrf(method: string, path: string): boolean {
    return (
        !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase()) ||
        path.split('?')[0] === '/user/logout'
    );
}
