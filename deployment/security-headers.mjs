// Production policy for the built Angular SPA. No inline script/style or eval.
// Local preview adds only the loopback APIs used by development and tests.
export function securityHeaders({ local = false } = {}) {
    // Add the same verified HTTPS origins as HTTPS_API_BASES in api-policy.ts.
    const connect = ["'self'", 'https://coord-back.shadoweb.fr'];
    if (local)
        connect.push(
            'http://localhost:9999',
            'http://127.0.0.1:9999',
            'http://127.0.0.1:4010',
            'http://127.0.0.1:4011',
        );
    return {
        'Content-Security-Policy': [
            "default-src 'none'",
            "script-src 'self'",
            "style-src 'self'",
            "img-src 'self' data:",
            "font-src 'self'",
            `connect-src ${connect.join(' ')}`,
            "base-uri 'self'",
            "object-src 'none'",
            "frame-src 'none'",
            "frame-ancestors 'none'",
            "form-action 'none'",
            'trusted-types angular angular#bundler',
            "require-trusted-types-for 'script'",
        ].join('; '),
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    };
}
