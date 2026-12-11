import { HttpClient, HttpErrorResponse, HttpXsrfTokenExtractor } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
    Cart,
    CartAddition,
    CartQuantityUpdate,
    Health,
    Login,
    Product,
    User,
    UserPatch,
} from './models';
import { UUID_PATTERN, validQuantity } from '../shared/format';

import { contractOperations as ops } from './schema.generated';

import { API_PAGE_ORIGIN } from '../security/api-origin.token';
import {
    CSRF_HEADER,
    CSRF_HEADER_VALUE,
    XSRF_HEADER,
    defaultApiUrl,
    requiresCsrf,
    trustedApiBase,
} from '../security/api-policy';
export class MarketplaceAPIError extends Error {
    constructor(
        message: string,
        readonly status = 0,
        readonly details: unknown = null,
    ) {
        super(message);
        this.name = 'MarketplaceAPIError';
    }
}
@Injectable({ providedIn: 'root' })
export class MarketplaceApi {
    private readonly http = inject(HttpClient);
    private readonly origin = inject(API_PAGE_ORIGIN);
    private readonly xsrf = inject(HttpXsrfTokenExtractor);
    private url = defaultApiUrl(this.origin);
    get baseUrl() {
        return this.url;
    }
    setBaseUrl(value: string) {
        this.url = trustedApiBase(value, this.origin);
    }
    private async request<T>(
        method: string,
        path: string,
        body?: unknown,
        credentials = true,
    ): Promise<T> {
        // A non-safelisted header forces a browser preflight for cross-origin mutations.
        // It is a CSRF defense only when the server rejects missing headers and untrusted origins.
        const base = trustedApiBase(this.url, this.origin);
        const headers: Record<string, string> = { Accept: 'application/json' };
        if (requiresCsrf(method, path)) {
            headers[CSRF_HEADER] = CSRF_HEADER_VALUE;
            // Never forward a frontend-origin CSRF cookie to another origin.
            // Same-origin backends may issue Angular's XSRF-TOKEN cookie.
            if (new URL(base).origin === this.origin) {
                const token = this.xsrf.getToken();
                if (token) headers[XSRF_HEADER] = token;
            }
        }
        try {
            // Text response lets empty 200/204 and non-JSON error bodies remain distinguishable.
            const response = await firstValueFrom(
                this.http.request(method, base + path, {
                    body,
                    withCredentials: credentials,
                    credentials: credentials ? 'include' : 'omit',
                    headers,
                    mode: 'cors',
                    redirect: 'error',
                    cache: 'no-store',
                    referrerPolicy: 'strict-origin',
                    observe: 'response',
                    responseType: 'text',
                }),
            );
            if (!response.body) return null as T;
            try {
                return JSON.parse(response.body) as T;
            } catch {
                throw new MarketplaceAPIError('The API returned invalid JSON.', response.status);
            }
        } catch (error) {
            if (error instanceof MarketplaceAPIError) throw error;
            if (!(error instanceof HttpErrorResponse) || error.status === 0) {
                throw new MarketplaceAPIError(
                    'Could not reach the API. Check the server URL and CORS settings.',
                    0,
                    error,
                );
            }
            let details: unknown = error.error;
            if (typeof details === 'string') {
                try {
                    details = JSON.parse(details);
                } catch {
                    details = { message: details };
                }
            }
            const message = (details as { message?: unknown } | null)?.message;
            throw new MarketplaceAPIError(
                typeof message === 'string' ? message : `Request failed (HTTP ${error.status}).`,
                error.status,
                details,
            );
        }
    }
    health() {
        return this.request<Health>(
            ops.Utils_health.method,
            ops.Utils_health.path,
            undefined,
            false,
        );
    }
    register(body: Login) {
        return this.request<User>(ops.Users_register.method, ops.Users_register.path, body);
    }
    login(body: Login) {
        return this.request<User>(ops.Users_login.method, ops.Users_login.path, body);
    }
    logout() {
        return this.request<null>(ops.Users_logout.method, ops.Users_logout.path);
    }
    editUser(body: UserPatch) {
        if (!body.username && !body.password)
            throw new Error('Enter a username or password to update.');
        return this.request<User | null>(ops.Users_edit.method, ops.Users_edit.path, body);
    }
    deleteUser() {
        return this.request<null>(ops.Users_delete.method, ops.Users_delete.path);
    }
    listProducts() {
        return this.request<Product[]>(
            ops.Products_list.method,
            ops.Products_list.path,
            undefined,
            false,
        );
    }
    searchProducts(query: string) {
        return this.request<Product[]>(
            ops.Products_search_by_name.method,
            `${ops.Products_search_by_name.path}?q=${encodeURIComponent(query)}`,
            undefined,
            false,
        );
    }
    getProduct(id: string) {
        if (!UUID_PATTERN.test(id)) throw new Error('A valid product UUIDv4 is required.');
        return this.request<Product>(
            ops.Products_get_product.method,
            ops.Products_get_product.path.replace('{id}', encodeURIComponent(id)),
            undefined,
            false,
        );
    }
    listCart() {
        return this.request<Cart>(ops.Cart_list.method, ops.Cart_list.path);
    }
    addToCart(product: string, quantity = 1) {
        if (!UUID_PATTERN.test(product)) throw new Error('A valid product UUIDv4 is required.');
        if (!validQuantity(quantity))
            throw new Error('Quantity must be a whole number between 1 and 1000.');
        const body: CartAddition = { product, quantity };
        return this.request<null>(ops.Cart_add_to_cart.method, ops.Cart_add_to_cart.path, body);
    }
    editCart(index: number, quantity: number) {
        if (!Number.isSafeInteger(index) || index < 0)
            throw new Error('A valid cart index is required.');
        if (!validQuantity(quantity))
            throw new Error('Quantity must be a whole number between 1 and 1000.');
        const body: CartQuantityUpdate = { quantity };
        return this.request<null>(
            ops.Cart_edit.method,
            `${ops.Cart_edit.path}?index=${encodeURIComponent(index)}`,
            body,
        );
    }
    deleteCart(index: number) {
        if (!Number.isSafeInteger(index) || index < 0)
            throw new Error('A valid cart index is required.');
        return this.request<null>(
            ops.Cart_delete.method,
            `${ops.Cart_delete.path}?index=${encodeURIComponent(index)}`,
        );
    }
    clearCart() {
        return this.request<null>(ops.Cart_clear.method, ops.Cart_clear.path);
    }
}
