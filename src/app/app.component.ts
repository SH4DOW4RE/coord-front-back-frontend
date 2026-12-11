import type { ElementRef, OnInit, OnDestroy } from '@angular/core';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { MarketplaceApi, MarketplaceAPIError } from './api/marketplace-api.service';
import type { CartItem, Product, User, UserPatch } from './api/models';
import type { AuthRequest } from './account/account.component';
import { AccountComponent } from './account/account.component';
import { CartComponent } from './cart/cart.component';
import { ShopComponent } from './shop/shop.component';
import { ProductDetailComponent } from './shop/product-detail.component';
import { cartTotals, UUID_PATTERN, USERNAME_PATTERN } from './shared/format';

import { defaultApiUrl, trustedApiBase } from './security/api-policy';

type View = 'shop' | 'cart' | 'account';
const API_KEY = 'mymarketplace.apiUrl';
const SESSION_PREFIX = 'mymarketplace.user.';
function readStorage(kind: 'localStorage' | 'sessionStorage', key: string): string | null {
    try {
        return window[kind].getItem(key);
    } catch {
        return null;
    }
}
function writeStorage(kind: 'localStorage' | 'sessionStorage', key: string, value: string | null) {
    try {
        if (value === null) window[kind].removeItem(key);
        else window[kind].setItem(key, value);
    } catch {
        /* Optional storage. */
    }
}
function restoreUser(url: string): User | null {
    try {
        const user = JSON.parse(readStorage('sessionStorage', SESSION_PREFIX + url) ?? 'null');
        return typeof user?.uuid === 'string' &&
            UUID_PATTERN.test(user.uuid) &&
            typeof user?.username === 'string' &&
            new RegExp(USERNAME_PATTERN).test(user.username)
            ? { uuid: user.uuid, username: user.username }
            : null;
    } catch {
        return null;
    }
}
function status(error: unknown): number {
    return error instanceof MarketplaceAPIError ? error.status : 0;
}
function message(error: unknown): string {
    if (status(error) === 401)
        return 'You are not signed in, or your session has expired. Please log in.';
    if (status(error) === 403)
        return 'The API refused this request (permissions or security policy).';
    return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
@Component({
    selector: 'app-root',
    imports: [ShopComponent, CartComponent, AccountComponent, ProductDetailComponent],
    templateUrl: './app.component.html',
})
export class AppComponent implements OnInit, OnDestroy {
    private readonly api = inject(MarketplaceApi);
    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
    private readonly account = viewChild.required(AccountComponent);
    readonly view = signal<View>('shop');
    readonly apiUrl = signal<string>(defaultApiUrl(window.location.origin));
    readonly health = signal('Checking...');
    readonly user = signal<User | null>(null);
    readonly products = signal<Product[]>([]);
    readonly query = signal('');
    readonly productsLoading = signal(true);
    readonly productsError = signal('');
    readonly cartItems = signal<CartItem[]>([]);
    readonly cartCount = computed(() => cartTotals(this.cartItems()).units);
    readonly cartLoading = signal(true);
    readonly cartError = signal('');
    readonly cartBusy = signal(false);
    readonly accountBusy = signal(false);
    readonly detail = signal<Product | null>(null);
    readonly detailError = signal('');
    readonly notice = signal('');
    readonly noticeError = signal(false);
    private generation = 0;
    private productRequest = 0;
    private cartRequest = 0;
    private detailRequest = 0;
    private toastTimer?: ReturnType<typeof setTimeout>;

    ngOnInit() {
        const origin = window.location.origin;
        try {
            this.apiUrl.set(
                trustedApiBase(
                    readStorage('localStorage', API_KEY) ?? defaultApiUrl(origin),
                    origin,
                ),
            );
        } catch {
            writeStorage('localStorage', API_KEY, null);
            this.apiUrl.set(defaultApiUrl(origin));
        }
        try {
            this.api.setBaseUrl(this.apiUrl());
        } catch (error) {
            this.health.set('API offline');
            this.productsLoading.set(false);
            this.cartLoading.set(false);
            this.productsError.set(message(error));
            this.cartError.set(message(error));
            return;
        }
        this.user.set(restoreUser(this.apiUrl()));
        this.reload();
    }
    ngOnDestroy() {
        this.generation++;
        this.productRequest++;
        this.cartRequest++;
        this.detailRequest++;
        clearTimeout(this.toastTimer);
    }
    private reload() {
        void this.checkHealth();
        void this.loadProducts();
        void this.loadCart();
    }
    private setUser(user: User | null) {
        this.user.set(user);
        writeStorage(
            'sessionStorage',
            SESSION_PREFIX + this.apiUrl(),
            user ? JSON.stringify({ uuid: user.uuid, username: user.username }) : null,
        );
    }
    private authError(error: unknown) {
        if (status(error) === 401 && this.user()) this.setUser(null);
    }
    private toast(text: string, error = false) {
        clearTimeout(this.toastTimer);
        this.notice.set(text);
        this.noticeError.set(error);
        this.toastTimer = setTimeout(() => this.notice.set(''), 4500);
    }
    navigate(view: View) {
        this.view.set(view);
        if (view === 'cart') void this.loadCart();
    }
    async checkHealth() {
        const generation = this.generation;
        this.health.set('Checking...');
        try {
            await this.api.health();
            if (generation === this.generation) this.health.set('API online');
        } catch {
            if (generation === this.generation) this.health.set('API offline');
        }
    }
    search(query: string) {
        this.query.set(query);
        void this.loadProducts();
    }
    async loadProducts() {
        const request = ++this.productRequest;
        const generation = this.generation;
        const query = this.query();
        this.productsLoading.set(true);
        this.productsError.set('');
        this.products.set([]);
        try {
            const products = await (query
                ? this.api.searchProducts(query)
                : this.api.listProducts());
            if (request !== this.productRequest || generation !== this.generation) return;
            if (!Array.isArray(products)) throw new Error('Unexpected products response from API.');
            this.products.set(products);
        } catch (error) {
            if (request !== this.productRequest || generation !== this.generation) return;
            if (status(error) !== 404) {
                this.authError(error);
                this.productsError.set(message(error));
            }
        } finally {
            if (request === this.productRequest && generation === this.generation)
                this.productsLoading.set(false);
        }
    }
    async loadCart() {
        const request = ++this.cartRequest;
        const generation = this.generation;
        this.cartLoading.set(true);
        this.cartError.set('');
        try {
            const cart = await this.api.listCart();
            if (request !== this.cartRequest || generation !== this.generation) return;
            if (!cart || !Array.isArray(cart.items))
                throw new Error('Unexpected cart response from API.');
            if (
                cart.owner?.uuid &&
                cart.owner.username &&
                (!this.user() || this.user()?.uuid !== cart.owner.uuid)
            )
                this.setUser(cart.owner);
            this.cartItems.set(cart.items);
        } catch (error) {
            if (request !== this.cartRequest || generation !== this.generation) return;
            this.cartItems.set([]);
            if (status(error) !== 404) {
                this.authError(error);
                this.cartError.set(message(error));
            }
        } finally {
            if (request === this.cartRequest && generation === this.generation)
                this.cartLoading.set(false);
        }
    }
    // Do not return false: Angular would cancel the default action of child clicks.
    onDialogClick(event: MouseEvent, dialog: HTMLDialogElement): void {
        if (event.target === dialog) {
            dialog.close();
        }
    }
    async openProduct(id: string) {
        const request = ++this.detailRequest;
        const generation = this.generation;
        const dialog = this.dialog().nativeElement;
        this.detail.set(null);
        this.detailError.set('');
        if (!dialog.open) dialog.showModal();
        try {
            const product = await this.api.getProduct(id);
            if (request === this.detailRequest && generation === this.generation && dialog.open)
                this.detail.set(product);
        } catch (error) {
            if (request === this.detailRequest && generation === this.generation && dialog.open)
                this.detailError.set(message(error));
        }
    }
    private async mutateCart(operation: () => Promise<unknown>, success: string, redirect = false) {
        if (this.cartBusy()) return;
        this.cartBusy.set(true);
        const generation = this.generation;
        try {
            await operation();
            if (generation !== this.generation) return;
            this.toast(success);
            await this.loadCart();
        } catch (error) {
            if (generation !== this.generation) return;
            this.authError(error);
            this.toast(message(error), true);
            if (redirect && status(error) === 401) {
                this.dialog().nativeElement.close();
                this.navigate('account');
            }
        } finally {
            if (generation === this.generation) this.cartBusy.set(false);
        }
    }
    addProduct(product: Product, quantity: number) {
        return this.mutateCart(
            () => this.api.addToCart(product.uuid, quantity),
            `${quantity} × ${product.name} added to cart.`,
            true,
        );
    }
    updateCart(index: number, quantity: number) {
        return this.mutateCart(() => this.api.editCart(index, quantity), 'Quantity updated.');
    }
    removeCart(index: number) {
        const item = this.cartItems()[index];
        if (item && window.confirm(`Remove ${item.name} from your cart?`))
            return this.mutateCart(() => this.api.deleteCart(index), 'Item removed from cart.');
    }
    clearCart() {
        if (window.confirm('Remove all items from your cart?'))
            return this.mutateCart(() => this.api.clearCart(), 'Cart cleared.');
    }
    private async accountAction(action: (current: () => boolean) => Promise<void>) {
        if (this.accountBusy()) return;
        this.accountBusy.set(true);
        const generation = this.generation;
        const current = () => generation === this.generation;
        try {
            await action(current);
        } catch (error) {
            if (current()) {
                this.authError(error);
                this.toast(message(error), true);
            }
        } finally {
            if (current()) this.accountBusy.set(false);
        }
    }
    authenticate({ mode, username, password }: AuthRequest) {
        return this.accountAction(async (current) => {
            if (mode === 'register') {
                await this.api.register({ username, password });
                if (!current()) return;
                this.account().mode.set('login');
                this.toast('Account created. Please log in.');
            } else {
                const user = await this.api.login({ username, password });
                if (!current()) return;
                if (!user?.uuid || !user.username)
                    throw new Error('The API did not return a valid user profile.');
                this.setUser(user);
                this.toast(`Welcome back, ${user.username}!`);
                await this.loadCart();
            }
        });
    }
    logout() {
        return this.accountAction(async (current) => {
            await this.api.logout();
            if (!current()) return;
            this.resetSession();
            this.toast('Logged out successfully.');
        });
    }
    private resetSession() {
        ++this.cartRequest;
        this.setUser(null);
        this.cartItems.set([]);
        this.cartError.set('');
        this.cartLoading.set(false);
    }
    editUser(patch: Omit<UserPatch, 'uuid'>) {
        const user = this.user();
        if (!user) return;
        if (patch.username === user.username) {
            this.toast('Your username is unchanged.');
            return;
        }
        return this.accountAction(async (current) => {
            const updated = await this.api.editUser({ uuid: user.uuid, ...patch });
            if (!current()) return;
            this.setUser(
                updated?.uuid && updated.username
                    ? updated
                    : { ...user, username: patch.username ?? user.username },
            );
            this.toast(patch.username ? 'Username updated.' : 'Password updated.');
        });
    }
    deleteUser() {
        if (window.confirm('Permanently delete your account? This cannot be undone.'))
            return this.accountAction(async (current) => {
                await this.api.deleteUser();
                if (!current()) return;
                this.resetSession();
                this.toast('Account deleted.');
            });
    }
    changeApi(value: string) {
        try {
            const next = trustedApiBase(value, window.location.origin);
            if (next === this.apiUrl()) {
                this.toast('API URL is already set.');
                return;
            }
            ++this.generation;
            this.api.setBaseUrl(next);
            this.apiUrl.set(next);
            writeStorage('localStorage', API_KEY, next);
            this.user.set(restoreUser(next));
            this.cartItems.set([]);
            this.products.set([]);
            this.query.set('');
            this.cartBusy.set(false);
            this.accountBusy.set(false);
            this.dialog().nativeElement.close();
            this.navigate('shop');
            this.toast('API server updated.');
            this.reload();
        } catch (error) {
            this.toast(message(error), true);
        }
    }
}
