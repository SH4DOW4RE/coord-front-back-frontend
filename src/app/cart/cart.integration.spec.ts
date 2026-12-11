import { getElement } from '../shared/test-utils';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CART, USER } from '../shared/fixtures';
import { CartComponent } from './cart.component';
describe('Cart component rendering (jsdom)', () => {
    it('renders supplied rows, quantities, line prices and totals; updates on new inputs', () => {
        const f = TestBed.createComponent(CartComponent);
        f.componentRef.setInput('items', CART);
        f.componentRef.setInput('user', USER);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        expect(root.querySelectorAll('.cart-item')).toHaveLength(2);
        expect(root.querySelector('.cart-line-total')?.textContent).toContain('2 × 39.95 = 79.90');
        expect(root.querySelector('#cart-summary')?.textContent).toContain(
            '2 products · 3 units · Subtotal: 92.40',
        );
        expect(root.querySelector<HTMLInputElement>('.quantity-input')?.value).toBe('2');
        f.componentRef.setInput('items', [{ ...CART[0], quantity: 4 }]);
        f.detectChanges();
        expect(root.querySelector('#cart-summary')?.textContent).toContain(
            '1 product · 4 units · Subtotal: 159.80',
        );
    });
    it('emits index-based update/remove/clear and blocks invalid quantity', () => {
        const f = TestBed.createComponent(CartComponent);
        f.componentRef.setInput('items', CART);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        const update = vi.fn(),
            remove = vi.fn(),
            clear = vi.fn();
        f.componentInstance.update.subscribe(update);
        f.componentInstance.remove.subscribe(remove);
        f.componentInstance.clear.subscribe(clear);
        const form = getElement<HTMLFormElement>(root, '.cart-quantity-form');
        getElement(form, 'input').value = '4';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        expect(update).toHaveBeenCalledWith({ index: 0, quantity: 4 });
        getElement(form, 'input').value = '1001';
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        expect(update).toHaveBeenCalledTimes(1);
        getElement<HTMLButtonElement>(root, '.remove-item').click();
        getElement<HTMLButtonElement>(root, '#clear-cart').click();
        expect(remove).toHaveBeenCalledWith(0);
        expect(clear).toHaveBeenCalledOnce();
    });
    it('renders empty, loading, guest and failure states', () => {
        const f = TestBed.createComponent(CartComponent);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        expect(root.textContent).toContain('Your cart is empty');
        expect(getElement<HTMLElement>(root, '#cart-footer').hidden).toBe(true);
        expect(getElement<HTMLElement>(root, '#cart-guest-hint').hidden).toBe(false);
        f.componentRef.setInput('loading', true);
        f.detectChanges();
        expect(root.textContent).toContain('Loading cart');
        f.componentRef.setInput('loading', false);
        f.componentRef.setInput('error', 'server error');
        f.detectChanges();
        expect(root.querySelector('.message-error')?.textContent).toContain('server error');
    });
});
