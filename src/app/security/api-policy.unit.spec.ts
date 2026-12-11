import { describe, expect, it } from 'vitest';
import { defaultApiUrl, requiresCsrf, trustedApiBase } from './api-policy';

const local = 'http://localhost:4200';
const deployed = 'https://shop.marketplace.com';
describe('trusted API destinations', () => {
    it('uses the development default locally and HTTPS in deployment', () => {
        expect(defaultApiUrl(local)).toBe('http://localhost:9999');
        expect(defaultApiUrl(deployed)).toBe('https://coord-back.shadoweb.fr');
    });
    it.each([
        'http://localhost:9999/',
        'http://127.0.0.1:9999',
        'http://127.0.0.1:4010',
        'http://localhost:4200/api',
    ])('accepts approved local endpoint %s', (value) => {
        expect(trustedApiBase(value, local)).toBe(value.replace(/\/$/, ''));
    });
    it.each([
        'https://marketplace.com',
        'https://staging.marketplace.com',
        'https://evil.example',
        'https://marketplace.com.evil.example',
        'https://marketplace.com@evil.example',
        'http://marketplace.com',
        'https://marketplace.com:444',
        'https://marketplace.com/evil',
        'javascript:alert(1)',
        '//evil.example',
        'https://marketplace.com?x=1',
        'https://marketplace.com#x',
    ])('rejects unauthorized target %s', (value) => {
        expect(() => trustedApiBase(value, local)).toThrow();
    });
    it('blocks loopback targets from deployed frontend and allows an HTTPS same-origin API', () => {
        expect(() => trustedApiBase('http://localhost:9999', deployed)).toThrow();
        expect(() => trustedApiBase('http://127.0.0.1:4010', deployed)).toThrow();
        expect(trustedApiBase(deployed + '/api', deployed)).toBe(deployed + '/api');
    });
    it('refuses insecure deployed frontend origins', () => {
        expect(() =>
            trustedApiBase('https://marketplace.com', 'http://shop.marketplace.com'),
        ).toThrow('HTTPS');
    });
    it('protects mutations and legacy GET logout but not ordinary reads', () => {
        for (const method of ['POST', 'PATCH', 'DELETE', 'PUT'])
            expect(requiresCsrf(method, '/cart')).toBe(true);
        expect(requiresCsrf('GET', '/user/logout')).toBe(true);
        expect(requiresCsrf('GET', '/products')).toBe(false);
        expect(requiresCsrf('OPTIONS', '/cart')).toBe(false);
    });
    it('accepts the approved production API', () => {
        expect(
            trustedApiBase('https://coord-back.shadoweb.fr', 'https://coord-front.shadoweb.fr'),
        ).toBe('https://coord-back.shadoweb.fr');
    });
});
