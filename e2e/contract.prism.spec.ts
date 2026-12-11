import { test, expect } from '@playwright/test';
const API = 'http://127.0.0.1:4010';
test('Angular frontend communicates with the unchanged OpenAPI Prism mock', async ({ page }) => {
    await page.addInitScript((url) => localStorage.setItem('mymarketplace.apiUrl', url), API);
    const health = page.waitForResponse(
        (r) => r.url() === API + '/health' && r.request().method() === 'GET',
    );
    const list = page.waitForResponse(
        (r) => r.url() === API + '/products' && r.request().method() === 'GET',
    );
    await page.goto('/');
    expect((await health).status()).toBe(200);
    expect((await list).status()).toBe(200);
    await expect(page.locator('#connection-text')).toHaveText('API online');
    await expect(page.locator('.product-card').first()).toBeVisible();
    const detail = page.waitForResponse(
        (r) =>
            r.url().startsWith(API + '/products/') &&
            !r.url().includes('/search') &&
            r.request().method() === 'GET',
    );
    await page.locator('.product-card-button').first().click();
    expect((await detail).status()).toBe(200);
    await expect(page.locator('.detail-name')).toBeVisible();
});
