import { test as base, expect, type Page } from '@playwright/test';
import { installMock, PASSWORD } from './mock-api';
import { PRODUCTS, USER } from '../src/app/shared/fixtures';
const test = base.extend<{ mock: Awaited<ReturnType<typeof installMock>> }>({
    mock: async ({ page }, use) => {
        const mock = await installMock(page);
        await page.goto('/');
        await expect(page.locator('#connection-text')).toHaveText('API online');
        await expect(page.locator('.product-card')).toHaveCount(3);
        await use(mock);
    },
});
async function tab(page: Page, name: 'shop' | 'cart' | 'account') {
    await page.locator(`.site-nav [data-view="${name}"]`).click();
}
async function login(page: Page) {
    await tab(page, 'account');
    await page.locator('#auth-username').fill(USER.username);
    await page.locator('#auth-password').fill(PASSWORD);
    await page.locator('#auth-submit').click();
    await expect(page.locator('#profile-username')).toHaveText(USER.username);
}
async function add(page: Page) {
    await tab(page, 'shop');
    await page.getByRole('button', { name: 'Add one Hoodie to cart' }).click();
    await expect(page.locator('#cart-count')).toHaveText('1');
}
const last = (mock: Awaited<ReturnType<typeof installMock>>, method: string, path: string) =>
    mock.requests.filter((r) => r.method === method && r.path === path).at(-1);

test('homepage, health, navigation, product list and details', async ({ page, mock }) => {
    expect(last(mock, 'GET', '/health')).toBeDefined();
    await expect(page.locator('#shop-title')).toBeVisible();
    await page.getByRole('button', { name: 'View details for Hoodie' }).click();
    await expect(page.locator('.detail-name')).toHaveText('Hoodie');
    await expect(page.locator('.chip')).toHaveText(['M', 'L', 'black']);
    expect(last(mock, 'GET', `/products/${PRODUCTS[0].uuid}`)).toBeDefined();
    await page.getByRole('button', { name: 'Close product details' }).click();
    await tab(page, 'cart');
    await expect(page.locator('#cart-title')).toBeVisible();
    await tab(page, 'account');
    await expect(page.locator('#account-title')).toBeVisible();
    await tab(page, 'shop');
    await expect(page.locator('#shop-title')).toBeVisible();
});
test('encoded search, empty search and clear', async ({ page, mock }) => {
    await page.locator('#product-search').fill('T & shirt');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('#products-message')).toContainText('No products found');
    expect(last(mock, 'GET', '/products/search')?.query).toBe('?q=T%20%26%20shirt');
    await page.locator('#product-search').fill('T-Shirt');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('.product-name')).toHaveText(['T-Shirt']);
    await page.locator('#clear-search').click();
    await expect(page.locator('.product-card')).toHaveCount(3);
});
for (const [sort, prices] of [
    ['price-low', ['12.50', '39.95', '60.00']],
    ['price-high', ['60.00', '39.95', '12.50']],
] as const)
    test(`sort ${sort}`, async ({ page, mock }) => {
        void mock;
        await page.locator('#sort-products').selectOption(sort);
        await expect(page.locator('.product-price')).toHaveText([...prices]);
    });
test('refresh and API error do not fabricate products', async ({ page, mock }) => {
    const before = mock.requests.filter((r) => r.path === '/products').length;
    await page.locator('#refresh-products').click();
    await expect
        .poll(() => mock.requests.filter((r) => r.path === '/products').length)
        .toBe(before + 1);
    await expect(page.locator('.product-card')).toHaveCount(3);
    mock.failNext = { method: 'GET', path: '/products', status: 503, message: 'offline' };
    await page.locator('#refresh-products').click();
    await expect(page.locator('#products-message')).toHaveText('offline');
    await expect(page.locator('.product-card')).toHaveCount(0);
});
for (const [username, password] of [
    ['abc', PASSWORD],
    ['BOB_123', PASSWORD],
    [USER.username, 'bad'],
])
    test(`invalid auth ${username}/${password === 'bad' ? 'bad password' : 'valid password'}`, async ({
        page,
        mock,
    }) => {
        await tab(page, 'account');
        await page.locator('#auth-username').fill(username);
        await page.locator('#auth-password').fill(password);
        await page.locator('#auth-submit').click();
        expect(last(mock, 'POST', '/user/login')).toBeUndefined();
        await expect(page.locator('#signed-in-panel')).toBeHidden();
    });
test('register sends body and returns to login', async ({ page, mock }) => {
    await tab(page, 'account');
    await page.locator('#register-tab').click();
    await page.locator('#auth-username').fill('alice_1');
    await page.locator('#auth-password').fill(PASSWORD);
    await page.locator('#auth-submit').click();
    await expect(page.locator('#auth-submit')).toHaveText('Log in');
    expect(last(mock, 'POST', '/user/register')?.body).toEqual({
        username: 'alice_1',
        password: PASSWORD,
    });
});
test('wrong login stays guest', async ({ page, mock }) => {
    await tab(page, 'account');
    await page.locator('#auth-username').fill(USER.username);
    await page.locator('#auth-password').fill('abcdAB123!!');
    await page.locator('#auth-submit').click();
    await expect(page.locator('#toast')).toContainText('not signed in');
    expect(last(mock, 'POST', '/user/login')).toBeDefined();
    await expect(page.locator('#user-badge')).toHaveText('Guest');
});
test('login, reload restores session, logout', async ({ page, mock }) => {
    await login(page);
    expect(last(mock, 'POST', '/user/login')?.body).toEqual({
        username: USER.username,
        password: PASSWORD,
    });
    await page.reload();
    await tab(page, 'account');
    await expect(page.locator('#profile-username')).toHaveText(USER.username);
    await page.locator('#logout-button').click();
    await expect(page.locator('#user-badge')).toHaveText('Guest');
    expect(last(mock, 'GET', '/user/logout')).toBeDefined();
});
test('change username and password include UUID', async ({ page, mock }) => {
    await login(page);
    await page.locator('#new-username').fill('alice_1');
    await page.getByRole('button', { name: 'Save username' }).click();
    await expect(page.locator('#profile-username')).toHaveText('alice_1');
    expect(last(mock, 'PATCH', '/user')?.body).toEqual({ uuid: USER.uuid, username: 'alice_1' });
    await page.locator('#new-password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page.locator('#toast')).toHaveText('Password updated.');
    expect(last(mock, 'PATCH', '/user')?.body).toEqual({ uuid: USER.uuid, password: PASSWORD });
});
test('account deletion cancellation and confirmation', async ({ page, mock }) => {
    await login(page);
    page.once('dialog', (d) => d.dismiss());
    await page.locator('#delete-account').click();
    expect(last(mock, 'DELETE', '/user')).toBeUndefined();
    page.once('dialog', (d) => d.accept());
    await page.locator('#delete-account').click();
    await expect(page.locator('#user-badge')).toHaveText('Guest');
    expect(last(mock, 'DELETE', '/user')).toBeDefined();
});
test('guest add redirects to login', async ({ page, mock }) => {
    await page.getByRole('button', { name: 'Add one Hoodie to cart' }).click();
    await expect(page.locator('#account-title')).toBeVisible();
    await expect(page.locator('#toast')).toContainText('not signed in');
    expect(last(mock, 'POST', '/cart')?.body).toEqual({ product: PRODUCTS[0].uuid, quantity: 1 });
});
test('card add, edit quantity, totals, cancel and confirm remove', async ({ page, mock }) => {
    await login(page);
    await add(page);
    expect(last(mock, 'POST', '/cart')?.body).toEqual({ product: PRODUCTS[0].uuid, quantity: 1 });
    await tab(page, 'cart');
    await expect(page.locator('.cart-item')).toHaveCount(1);
    await page.locator('.cart-quantity-form input').fill('3');
    await page.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(page.locator('#cart-summary')).toContainText('3 units · Subtotal: 119.85');
    await expect(page.locator('#cart-count')).toHaveText('3');
    expect(last(mock, 'PATCH', '/cart')).toMatchObject({
        query: '?index=0',
        body: { quantity: 3 },
    });
    page.once('dialog', (d) => d.dismiss());
    await page.locator('.remove-item').click();
    expect(last(mock, 'DELETE', '/cart')).toBeUndefined();
    page.once('dialog', (d) => d.accept());
    await page.locator('.remove-item').click();
    await expect(page.locator('#cart-message')).toContainText('Your cart is empty');
    expect(last(mock, 'DELETE', '/cart')?.query).toBe('?index=0');
});
test('detail add selected quantity and clear cart', async ({ page, mock }) => {
    await login(page);
    await tab(page, 'shop');
    await page.getByRole('button', { name: 'View details for Hoodie' }).click();
    await expect(page.locator('.detail-name')).toHaveText('Hoodie');
    await page.locator('.detail-add-form input').fill('2');
    await page.locator('.detail-add-form button').click();
    await expect(page.locator('#cart-count')).toHaveText('2');
    expect(last(mock, 'POST', '/cart')?.body).toEqual({ product: PRODUCTS[0].uuid, quantity: 2 });
    await page.locator('#close-dialog').click();
    await tab(page, 'cart');
    await expect(page.locator('.cart-item')).toHaveCount(1);
    page.once('dialog', (d) => d.accept());
    await page.locator('#clear-cart').click();
    await expect(page.locator('#cart-message')).toContainText('Your cart is empty');
    expect(last(mock, 'DELETE', '/cart/clear')).toBeDefined();
});
for (const quantity of ['0', '1001', '1.5', ''])
    test(`invalid detail/cart quantity ${quantity || 'empty'}`, async ({ page, mock }) => {
        await login(page);
        await tab(page, 'shop');
        await page.getByRole('button', { name: 'View details for Hoodie' }).click();
        await expect(page.locator('.detail-name')).toHaveText('Hoodie');
        await page.locator('.detail-add-form input').fill(quantity);
        await page.locator('.detail-add-form button').click();
        expect(last(mock, 'POST', '/cart')).toBeUndefined();
        await page.locator('#close-dialog').click();
        await add(page);
        await tab(page, 'cart');
        await expect(page.locator('.cart-item')).toHaveCount(1);
        await page.locator('.cart-quantity-form input').fill(quantity);
        await page.getByRole('button', { name: 'Update', exact: true }).click();
        expect(last(mock, 'PATCH', '/cart')).toBeUndefined();
    });
