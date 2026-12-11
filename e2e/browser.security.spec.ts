import { test, expect } from '@playwright/test';
import { installMock } from './mock-api';
import { PRODUCTS, USER } from '../src/app/shared/fixtures';
const API = 'http://127.0.0.1:4011';
const FRONT = 'http://127.0.0.1:4200';
const ATTACKER = 'http://127.0.0.1:4012';
interface NetworkEvent {
    method: string;
    path: string;
    origin: string;
    csrf: string;
    hasCookie: boolean;
    requestedMethod: string;
    requestedHeaders: string;
}
test('enforces CSP and Trusted Types on the production build and renders API markup safely', async ({
    page,
}) => {
    const mock = await installMock(page);
    const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
    // Intentionally violate the OpenAPI schema to simulate
    // a malicious or compromised API response.
    mock.products[0] = {
        ...PRODUCTS[0],
        name: payload,
        seller: {
            ...USER,
            username: payload,
        },
        colors: [payload],
    } as unknown as (typeof PRODUCTS)[number];
    const navigation = await page.goto('/');
    const csp = navigation?.headers()['content-security-policy'] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(navigation?.headers()['x-content-type-options']).toBe('nosniff');
    await expect(page.locator('.product-name').first()).toHaveText(payload);
    await expect(
        page.locator('.product-card img, .product-card script, .product-card [onerror]'),
    ).toHaveCount(0);
    await page.locator('.product-card-button').first().click();
    await expect(page.locator('.detail-name')).toHaveText(payload);
    await expect(page.locator('#product-dialog img, #product-dialog script')).toHaveCount(0);
    expect(await page.evaluate(() => Reflect.get(window, '__xss'))).toBeUndefined();
    const result = await page.evaluate(async (attacker) => {
        const event = new Promise<string>((resolve) =>
            document.addEventListener('securitypolicyviolation', (e) => {
                if (e.effectiveDirective === 'connect-src') {
                    resolve(e.effectiveDirective);
                }
            }),
        );
        let trustedTypesBlocked = false;
        try {
            document.createElement('div').innerHTML = '<b>untrusted</b>';
        } catch {
            trustedTypesBlocked = true;
        }
        let fetchBlocked = false;
        try {
            await fetch(attacker);
        } catch {
            fetchBlocked = true;
        }
        return {
            trustedTypesBlocked,
            fetchBlocked,
            directive: await Promise.race([
                event,
                new Promise<string>((resolve) => setTimeout(() => resolve('missing'), 2000)),
            ]),
        };
    }, ATTACKER);
    expect(result).toEqual({
        trustedTypesBlocked: true,
        fetchBlocked: true,
        directive: 'connect-src',
    });
    await page.locator('#close-dialog').click();
    await page.locator('#api-url').fill('https://unapproved.example');
    await page.locator('#api-url-form button').click();
    await expect(page.locator('#toast')).toContainText('not approved');
    expect(await page.evaluate(() => localStorage.getItem('mymarketplace.apiUrl'))).toBe(
        FRONT + '/api',
    );
});
test('real credentialed CORS, automatic preflight, SOP and CSRF rejection', async ({
    page,
    context,
    request,
}) => {
    const events = async (): Promise<NetworkEvent[]> =>
        (await request.get(API + '/__events')).json();
    const start = (await events()).length;
    await page.addInitScript((url) => localStorage.setItem('mymarketplace.apiUrl', url), API);
    await page.goto('/');
    await expect(page.locator('#connection-text')).toHaveText('API online');
    await expect(page.locator('.product-card')).toHaveCount(1);
    await page.locator('.site-nav [data-view="account"]').click();
    await page.locator('#auth-username').fill(USER.username);
    await page.locator('#auth-password').fill('abcdAB123!@');
    await page.locator('#auth-submit').click();
    await expect(page.locator('#profile-username')).toHaveText(USER.username);
    await expect
        .poll(async () =>
            (await events()).slice(start).some((e) => e.path === '/cart' && e.hasCookie),
        )
        .toBe(true);
    const cookie = (await context.cookies(API)).find((c) => c.name === 'marketplace_dev_session');
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect(await page.evaluate(() => document.cookie)).not.toContain('marketplace_dev_session');
    const traffic = (await events()).slice(start);
    const preflight = traffic.findIndex((e) => e.method === 'OPTIONS' && e.path === '/user/login');
    const login = traffic.findIndex((e) => e.method === 'POST' && e.path === '/user/login');
    expect(preflight).toBeGreaterThanOrEqual(0);
    expect(login).toBeGreaterThan(preflight);
    expect(traffic[preflight]).toMatchObject({
        origin: FRONT,
        requestedMethod: 'POST',
        hasCookie: false,
    });
    expect(traffic[preflight].requestedHeaders.toLowerCase()).toContain('x-csrf-protection');
    expect(traffic[login].csrf).toBe('1');
    // Public product requests don't use cookies, even after authentication.
    await page.locator('.site-nav [data-view="shop"]').click();
    await page.locator('#refresh-products').click();
    await expect
        .poll(
            async () =>
                (await events())
                    .slice(start)
                    .filter((e) => e.path === '/products' && e.method === 'GET').length,
        )
        .toBeGreaterThanOrEqual(2);
    expect(
        (await events())
            .slice(start)
            .filter((e) => e.path === '/products')
            .every((e) => !e.hasCookie),
    ).toBe(true);
    const hostile = await context.newPage();
    await hostile.goto(ATTACKER);
    const attackStart = (await events()).length;
    const attack = await hostile.evaluate(async (api) => {
        // The browser must refuse to expose a cross-origin response without CORS approval.
        let corsBlocked = false,
            preflightBlocked = false,
            simpleBlocked = false;
        try {
            await fetch(api + '/health', { credentials: 'include' });
        } catch {
            corsBlocked = true;
        }
        try {
            await fetch(api + '/user/logout', {
                credentials: 'include',
                headers: { 'X-CSRF-Protection': '1' },
            });
        } catch {
            preflightBlocked = true;
        }
        // A simple GET can reach the server; server-side CSRF validation must reject it.
        try {
            await fetch(api + '/user/logout', { credentials: 'include' });
        } catch {
            simpleBlocked = true;
        }
        const frame = document.createElement('iframe');
        const loaded = new Promise<void>((resolve) =>
            frame.addEventListener('load', () => resolve(), { once: true }),
        );
        frame.src = api + '/health';
        document.body.append(frame);
        await loaded;
        const frameWindow = frame.contentWindow;
        if (frameWindow === null) {
            throw new Error('The cross-origin iframe failed to initialize.');
        }
        let sopBlocked = false;
        try {
            void frameWindow.document.body;
        } catch (error) {
            if (!(error instanceof DOMException) || error.name !== 'SecurityError') {
                throw error;
            }
            sopBlocked = true;
        }
        return { corsBlocked, preflightBlocked, simpleBlocked, sopBlocked };
    }, API);
    expect(attack).toEqual({
        corsBlocked: true,
        preflightBlocked: true,
        simpleBlocked: true,
        sopBlocked: true,
    });
    const attacks = (await events()).slice(attackStart).filter((e) => e.origin === ATTACKER);
    expect(attacks).toEqual(
        expect.arrayContaining([
            expect.objectContaining({ method: 'OPTIONS', path: '/user/logout', hasCookie: false }),
            expect.objectContaining({
                method: 'GET',
                path: '/user/logout',
                hasCookie: true,
                csrf: '',
            }),
        ]),
    );
    expect(
        attacks.some((e) => e.method === 'GET' && e.path === '/user/logout' && e.csrf === '1'),
    ).toBe(false);
    expect((await context.cookies(API)).some((c) => c.name === 'marketplace_dev_session')).toBe(
        true,
    );
    // A blocked response alone is not proof of CSRF prevention: check the server session survived.
    expect(
        await page.evaluate(
            async (api) => (await fetch(api + '/cart', { credentials: 'include' })).status,
            API,
        ),
    ).toBe(200);
    await hostile.close();
    await page.locator('.site-nav [data-view="account"]').click();
    await page.locator('#logout-button').click();
    await expect(page.locator('#user-badge')).toHaveText('Guest');
    await expect
        .poll(async () =>
            (await context.cookies(API)).some((c) => c.name === 'marketplace_dev_session'),
        )
        .toBe(false);
    expect((await events()).slice(start)).toEqual(
        expect.arrayContaining([
            expect.objectContaining({
                method: 'OPTIONS',
                path: '/user/logout',
                origin: FRONT,
                requestedMethod: 'GET',
                hasCookie: false,
            }),
            expect.objectContaining({
                method: 'GET',
                path: '/user/logout',
                origin: FRONT,
                csrf: '1',
                hasCookie: true,
            }),
        ]),
    );
});
