import type { Page, Route } from '@playwright/test';
import type {
    CartItem,
    User,
    Login,
    UserPatch,
    CartAddition,
    CartQuantityUpdate,
} from '../src/app/api/models';
import { PRODUCTS, USER } from '../src/app/shared/fixtures';
import { validQuantity } from '../src/app/shared/format';
export const MOCK_URL = 'http://127.0.0.1:4200/api';
export const PASSWORD = 'abcdAB123!@';
export interface RecordedRequest {
    method: string;
    path: string;
    query: string;
    body: unknown;
}
export async function installMock(page: Page) {
    const state = {
        products: structuredClone(PRODUCTS),
        cart: [] as CartItem[],
        user: null as User | null,
        requests: [] as RecordedRequest[],
        failNext: null as { method: string; path: string; status: number; message: string } | null,
    };
    await page.addInitScript((url) => localStorage.setItem('mymarketplace.apiUrl', url), MOCK_URL);
    await page.route(`${MOCK_URL}/**`, async (route: Route) => {
        const request = route.request(),
            url = new URL(request.url()),
            path = url.pathname.slice('/api'.length),
            method = request.method();
        const body: unknown = request.postData() ? request.postDataJSON() : null;
        state.requests.push({ method, path, query: url.search, body });
        const json = (status: number, data?: unknown) =>
            route.fulfill({ status, ...(data === undefined ? {} : { json: data }) });
        const error = (status: number, message: string) => json(status, { code: status, message });
        if (state.failNext?.method === method && state.failNext.path === path) {
            const fail = state.failNext;
            state.failNext = null;
            return error(fail.status, fail.message);
        }
        if (method === 'GET' && path === '/health')
            return json(200, { status: 'All systems operational.' });
        if (method === 'GET' && path === '/products') return json(200, state.products);
        if (method === 'GET' && path === '/products/search') {
            const found = state.products.filter((p) =>
                p.name.toLowerCase().includes((url.searchParams.get('q') ?? '').toLowerCase()),
            );
            return found.length ? json(200, found) : error(404, 'No Products found.');
        }
        if (method === 'GET' && path.startsWith('/products/')) {
            const product = state.products.find(
                (p) => p.uuid === decodeURIComponent(path.slice('/products/'.length)),
            );
            return product ? json(200, product) : error(404, 'Product Not Found.');
        }
        if (method === 'POST' && path === '/user/login') {
            const login = body as Login;
            if (login.username !== USER.username || login.password !== PASSWORD)
                return error(401, 'Invalid Username or Password.');
            state.user = { ...USER };
            return json(200, state.user);
        }
        if (method === 'POST' && path === '/user/register') {
            const login = body as Login;
            return login.username === USER.username
                ? error(409, 'Username already taken.')
                : json(200, { uuid: USER.uuid, username: login.username });
        }
        if (method === 'GET' && path === '/user/logout') {
            state.user = null;
            state.cart = [];
            return json(200);
        }
        if (method === 'PATCH' && path === '/user') {
            const patch = body as UserPatch;
            if (!state.user) return error(401, 'Sign in.');
            if (patch.uuid !== state.user.uuid) return error(404, 'User not found.');
            if (patch.username) state.user.username = patch.username;
            return json(200, state.user);
        }
        if (method === 'DELETE' && path === '/user') {
            state.user = null;
            state.cart = [];
            return json(204);
        }
        if (method === 'GET' && path === '/cart')
            return state.user && state.cart.length
                ? json(200, { owner: state.user, items: state.cart })
                : error(404, 'Cart is empty.');
        if (method === 'POST' && path === '/cart') {
            if (!state.user) return error(401, 'Sign in.');
            const add = body as CartAddition;
            const p = state.products.find((x) => x.uuid === add.product);
            if (!p) return error(404, 'Product Not Found.');
            if (!validQuantity(add.quantity)) return error(400, 'Bad quantity.');
            const row = state.cart.find((x) => x.uuid === p.uuid);
            if (row) {
                if (!validQuantity(row.quantity + add.quantity)) return error(400, 'Bad quantity.');
                row.quantity += add.quantity;
            } else state.cart.push({ ...p, quantity: add.quantity });
            return json(200);
        }
        if (path === '/cart' && ['PATCH', 'DELETE'].includes(method)) {
            const index = Number(url.searchParams.get('index'));
            if (!state.user) return error(401, 'Sign in.');
            if (!url.searchParams.has('index') || !Number.isInteger(index) || !state.cart[index])
                return error(404, 'Cart Product Not Found.');
            if (method === 'PATCH') {
                const { quantity } = body as CartQuantityUpdate;
                if (!validQuantity(quantity)) return error(400, 'Bad quantity.');
                state.cart[index].quantity = quantity;
            } else state.cart.splice(index, 1);
            return json(200);
        }
        if (method === 'DELETE' && path === '/cart/clear') {
            state.cart = [];
            return json(200);
        }
        return error(404, `Unhandled route ${method} ${path}`);
    });
    return state;
}
