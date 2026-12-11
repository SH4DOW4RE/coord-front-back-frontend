import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { securityHeaders } from '../deployment/security-headers.mjs';

test('production CSP enforces restrictive directives without local development targets', () => {
    const headers = securityHeaders();
    const csp = headers['Content-Security-Policy'];
    for (const directive of [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "form-action 'none'",
        "require-trusted-types-for 'script'",
    ])
        assert.ok(csp.includes(directive), directive);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|localhost|127\.0\.0\.1/);
    assert.ok(csp.includes("connect-src 'self' https://coord-back.shadoweb.fr;"));
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['X-Frame-Options'], 'DENY');
});
test('local CSP allows only the documented API destinations; nginx matches production', () => {
    const csp = securityHeaders({ local: true })['Content-Security-Policy'];
    const apiPolicy = readFileSync(
        new URL('../src/app/security/api-policy.ts', import.meta.url),
        'utf8',
    );
    for (const origin of [
        'http://localhost:9999',
        'http://127.0.0.1:9999',
        'http://127.0.0.1:4010',
        'http://127.0.0.1:4011',
    ]) {
        assert.ok(csp.includes(origin));
        assert.ok(apiPolicy.includes(origin) || origin === 'http://localhost:9999');
    }
    const nginx = readFileSync(
        new URL('../deployment/nginx-security.conf', import.meta.url),
        'utf8',
    );
    for (const [name, value] of Object.entries(securityHeaders()))
        assert.ok(nginx.includes(`add_header ${name} "${value}" always;`));
});
