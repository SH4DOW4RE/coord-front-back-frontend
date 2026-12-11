import { describe, expect, it } from 'vitest';
import { contractConstraints } from '../api/schema.generated';
import { CART, PRODUCTS } from './fixtures';
import {
    cartTotals,
    formatPrice,
    normalizeUrl,
    PASSWORD_PATTERN,
    sortProducts,
    stockLabel,
    USERNAME_PATTERN,
    UUID_PATTERN,
    validQuantity,
} from './format';

describe('Formatting and contract constraints', () => {
    it('uses the exact contract patterns', () => {
        expect(USERNAME_PATTERN).toBe(contractConstraints.usernamePattern);
        expect(PASSWORD_PATTERN).toBe(contractConstraints.passwordPattern);
        expect(UUID_PATTERN.source).toBe(contractConstraints.uuidPattern);
    });
    it.each([0, -1, 1001, 1.5, NaN, Infinity])('rejects invalid quantity %s', (q) =>
        expect(validQuantity(q)).toBe(false),
    );
    it('accepts contract quantity boundaries', () => {
        expect(validQuantity(contractConstraints.addQuantity.minimum)).toBe(true);
        expect(validQuantity(contractConstraints.addQuantity.maximum)).toBe(true);
        expect(validQuantity(contractConstraints.editQuantity.maximum + 1)).toBe(false);
    });
    it('sorts numerically without mutating supplied products', () => {
        expect(sortProducts(PRODUCTS, 'price-low').map((x) => x.price)).toEqual([12.5, 39.95, 60]);
        expect(sortProducts(PRODUCTS, 'price-high').map((x) => x.price)).toEqual([60, 39.95, 12.5]);
        expect(sortProducts(PRODUCTS, 'name').map((x) => x.name)).toEqual([
            'Hoodie',
            'Jeans',
            'T-Shirt',
        ]);
        expect(PRODUCTS[0].name).toBe('Hoodie');
    });
    it('calculates total units and monetary subtotal', () =>
        expect(cartTotals(CART)).toEqual({ units: 3, subtotal: 92.4 }));
    it('formats without currency and handles out of stock', () => {
        expect(formatPrice(12.5)).toBe('12.50');
        expect(formatPrice(NaN)).toBe('—');
        expect(stockLabel({ ...PRODUCTS[0], stock: 0 })).toBe('Out of stock');
    });
    it('normalizes API URL', () =>
        expect(normalizeUrl(' http://localhost:9999/// ')).toBe('http://localhost:9999'));
    it.each([
        'ftp://example.com',
        'https://u:p@example.com',
        'https://example.com?q=x',
        'https://example.com#x',
        'invalid',
    ])('rejects unsafe URL %s', (url) => expect(() => normalizeUrl(url)).toThrow());
});
