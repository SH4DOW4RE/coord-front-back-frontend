import { getElement } from './shared/test-utils';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app.component';
import { MarketplaceApi, MarketplaceAPIError } from './api/marketplace-api.service';
import { PRODUCTS } from './shared/fixtures';
// Exercise the real parent template and event bubbling in jsdom. Dispatching a
// submit event directly on the child form would miss a cancelled button click.
describe('Product dialog integration', () => {
    async function renderDialog() {
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: MarketplaceApi,
                    useValue: {
                        setBaseUrl: vi.fn(),
                        health: vi.fn().mockResolvedValue({ status: 'All systems operational.' }),
                        listProducts: vi.fn().mockResolvedValue(PRODUCTS),
                        listCart: vi
                            .fn()
                            .mockRejectedValue(new MarketplaceAPIError('Cart is empty.', 404)),
                    },
                },
            ],
        });
        const fixture = TestBed.createComponent(AppComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.componentInstance.detail.set(PRODUCTS[0]);
        fixture.detectChanges();
        const root: HTMLElement = fixture.nativeElement;
        const dialog = getElement<HTMLDialogElement>(root, '#product-dialog');
        // jsdom need not implement showModal()/the browser top layer for these tests.
        dialog.setAttribute('open', '');
        const close = vi.fn(() => dialog.removeAttribute('open'));
        Object.defineProperty(dialog, 'close', { configurable: true, value: close });
        const add = vi.spyOn(fixture.componentInstance, 'addProduct').mockResolvedValue(undefined);
        const quantity = getElement<HTMLInputElement>(dialog, '.detail-add-form input');
        const button = getElement<HTMLButtonElement>(dialog, '.detail-add-form button');
        return { dialog, close, add, quantity, button };
    }
    it('lets a valid submit-button click bubble without cancelling form submission', async () => {
        const { dialog, close, add, quantity, button } = await renderDialog();
        quantity.value = '2';
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        expect(button.dispatchEvent(click)).toBe(true);
        expect(click.defaultPrevented).toBe(false);
        expect(add).toHaveBeenCalledTimes(1);
        expect(add).toHaveBeenCalledWith(PRODUCTS[0], 2);
        expect(close).not.toHaveBeenCalled();
        expect(dialog.open).toBe(true);
    });
    it.each(['0', '1001', '1.5', ''])(
        'rejects invalid quantity %j without cancelling the click',
        async (value) => {
            const { dialog, close, add, quantity, button } = await renderDialog();
            quantity.value = value;
            const click = new MouseEvent('click', { bubbles: true, cancelable: true });
            expect(button.dispatchEvent(click)).toBe(true);
            expect(click.defaultPrevented).toBe(false);
            expect(add).not.toHaveBeenCalled();
            expect(close).not.toHaveBeenCalled();
            expect(dialog.open).toBe(true);
        },
    );
    it('closes on a dialog-surface click, but not a click on its contents', async () => {
        const { dialog, close, add } = await renderDialog();
        const heading = getElement<HTMLElement>(dialog, '.detail-name');
        expect(
            heading.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })),
        ).toBe(true);
        expect(close).not.toHaveBeenCalled();
        expect(dialog.open).toBe(true);
        expect(
            dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })),
        ).toBe(true);
        expect(close).toHaveBeenCalledTimes(1);
        expect(dialog.open).toBe(false);
        expect(add).not.toHaveBeenCalled();
    });
});
describe('API destination trust boundary', () => {
    it('discards an unapproved persisted API URL before any request', async () => {
        const key = 'mymarketplace.apiUrl';
        const previous = localStorage.getItem(key);
        localStorage.setItem(key, 'https://unapproved.example');
        const setBaseUrl = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                {
                    provide: MarketplaceApi,
                    useValue: {
                        setBaseUrl,
                        health: vi.fn().mockResolvedValue({ status: 'ok' }),
                        listProducts: vi.fn().mockResolvedValue([]),
                        listCart: vi
                            .fn()
                            .mockRejectedValue(new MarketplaceAPIError('Cart empty', 404)),
                    },
                },
            ],
        });
        try {
            const fixture = TestBed.createComponent(AppComponent);
            fixture.detectChanges();
            await fixture.whenStable();
            expect(localStorage.getItem(key)).toBeNull();
            expect(setBaseUrl).toHaveBeenCalledTimes(1);
            expect(setBaseUrl).toHaveBeenCalledWith(fixture.componentInstance.apiUrl());
            expect(fixture.componentInstance.apiUrl()).not.toContain('unapproved.example');
        } finally {
            if (previous === null) {
                localStorage.removeItem(key);
            } else {
                localStorage.setItem(key, previous);
            }
        }
    });
});
