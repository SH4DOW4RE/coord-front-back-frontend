import { getElement } from '../shared/test-utils';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../shared/fixtures';
import { ShopComponent } from './shop.component';
import { ProductCardComponent } from './product-card.component';
import { ProductDetailComponent } from './product-detail.component';
describe('Shop component rendering (jsdom)', () => {
    let fixture: ComponentFixture<ShopComponent>;
    let root: HTMLElement;
    beforeEach(() => {
        fixture = TestBed.createComponent(ShopComponent);
        root = fixture.nativeElement;
        fixture.componentRef.setInput('products', PRODUCTS);
        fixture.detectChanges();
    });
    it('renders all supplied product cards, names, prices and stock', () => {
        expect(root.querySelectorAll('.product-card')).toHaveLength(3);
        expect(
            [...root.querySelectorAll('.product-name')].map((x) => x.textContent?.trim()),
        ).toEqual(['Hoodie', 'T-Shirt', 'Jeans']);
        expect(
            [...root.querySelectorAll('.product-price')].map((x) => x.textContent?.trim()),
        ).toEqual(['39.95', '12.50', '60.00']);
        expect(root.textContent).toContain('10 in stock · 2 sizes');
    });
    it.each([
        ['price-low', ['12.50', '39.95', '60.00']],
        ['price-high', ['60.00', '39.95', '12.50']],
    ])('renders sorting %s', (sort, prices) => {
        const select = getElement(root, 'select');
        select.value = sort as string;
        select.dispatchEvent(new Event('change'));
        fixture.detectChanges();
        expect(
            [...root.querySelectorAll('.product-price')].map((x) => x.textContent?.trim()),
        ).toEqual(prices);
    });
    it('emits search and clear; renders filtered inputs', () => {
        const search = vi.fn();
        fixture.componentInstance.searchRequested.subscribe(search);
        getElement<HTMLInputElement>(root, '#product-search').value = 'T-Shirt';
        getElement(root, 'form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(search).toHaveBeenCalledWith('T-Shirt');
        fixture.componentRef.setInput('query', 'T-Shirt');
        fixture.componentRef.setInput('products', [PRODUCTS[1]]);
        fixture.detectChanges();
        expect(root.querySelectorAll('.product-card')).toHaveLength(1);
        getElement<HTMLButtonElement>(root, '#clear-search').click();
        expect(search).toHaveBeenLastCalledWith('');
    });
    it('renders empty search, empty catalog, loading and error states', () => {
        fixture.componentRef.setInput('products', []);
        fixture.componentRef.setInput('query', 'nothing');
        fixture.detectChanges();
        expect(root.textContent).toContain('No products found for “nothing”.');
        fixture.componentRef.setInput('query', '');
        fixture.detectChanges();
        expect(root.textContent).toContain('No products are available yet.');
        fixture.componentRef.setInput('loading', true);
        fixture.detectChanges();
        expect(root.textContent).toContain('Loading products...');
        fixture.componentRef.setInput('loading', false);
        fixture.componentRef.setInput('error', 'offline');
        fixture.detectChanges();
        expect(root.querySelector('.message-error')?.textContent).toContain('offline');
        expect(root.querySelectorAll('.product-card')).toHaveLength(0);
    });
});
describe('Product card and detail rendering', () => {
    it('renders card input and emits selected product/UUID', () => {
        const f = TestBed.createComponent(ProductCardComponent);
        f.componentRef.setInput('product', { ...PRODUCTS[0], stock: 0 });
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        expect(root.textContent).toContain('Out of stock');
        expect(root.textContent).toContain('bob_123');
        const add = vi.fn(),
            details = vi.fn();
        f.componentInstance.add.subscribe(add);
        f.componentInstance.details.subscribe(details);
        getElement<HTMLButtonElement>(root, '.add-to-cart-button').click();
        getElement<HTMLButtonElement>(root, '.product-card-button').click();
        expect(add).toHaveBeenCalledWith(expect.objectContaining({ uuid: PRODUCTS[0].uuid }));
        expect(details).toHaveBeenCalledWith(PRODUCTS[0].uuid);
        f.componentRef.setInput('busy', true);
        f.detectChanges();
        expect(getElement<HTMLButtonElement>(root, '.add-to-cart-button').disabled).toBe(true);
    });
    it('renders complete details, chips, references and emits chosen quantity', () => {
        const f = TestBed.createComponent(ProductDetailComponent);
        f.componentRef.setInput('product', PRODUCTS[0]);
        f.detectChanges();
        const root: HTMLElement = f.nativeElement;
        expect(root.querySelector('.detail-name')?.textContent).toContain('Hoodie');
        expect([...root.querySelectorAll('.chip')].map((x) => x.textContent?.trim())).toEqual([
            'M',
            'L',
            'black',
        ]);
        expect(root.textContent).toContain(PRODUCTS[0].uuid);
        expect(root.textContent).toContain('No images listed');
        const add = vi.fn();
        f.componentInstance.add.subscribe(add);
        getElement(root, 'input').value = '3';
        getElement(root, 'form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(add).toHaveBeenCalledWith({ product: PRODUCTS[0], quantity: 3 });
        getElement(root, 'input').value = '0';
        getElement(root, 'form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(add).toHaveBeenCalledTimes(1);
    });
    it('renders detail loading and failure', () => {
        const f = TestBed.createComponent(ProductDetailComponent);
        f.detectChanges();
        expect(f.nativeElement.textContent).toContain('Loading details');
        f.componentRef.setInput('error', 'not found');
        f.detectChanges();
        expect(f.nativeElement.querySelector('.error-text').textContent).toContain('not found');
    });
});
describe('Untrusted API text', () => {
    it('renders markup in product names, sellers, and colors as text, not DOM', () => {
        const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>';
        const product = {
            ...PRODUCTS[0],
            name: payload,
            seller: { ...PRODUCTS[0].seller, username: payload },
            colors: [payload],
        };
        const card = TestBed.createComponent(ProductCardComponent);
        card.componentRef.setInput('product', product);
        card.detectChanges();
        const cardRoot: HTMLElement = card.nativeElement;
        expect(cardRoot.querySelector('.product-name')?.textContent).toBe(payload);
        expect(cardRoot.querySelectorAll('img,script,[onerror]')).toHaveLength(0);
        const detail = TestBed.createComponent(ProductDetailComponent);
        detail.componentRef.setInput('product', product);
        detail.detectChanges();
        const detailRoot: HTMLElement = detail.nativeElement;
        expect(detailRoot.querySelector('.detail-name')?.textContent).toBe(payload);
        expect(detailRoot.textContent).toContain(payload);
        expect(detailRoot.querySelectorAll('img,script,[onerror]')).toHaveLength(0);
    });
});
