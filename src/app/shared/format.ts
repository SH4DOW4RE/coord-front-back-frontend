import type { CartItem, Product } from '../api/models';
import { contractConstraints } from '../api/schema.generated';
export const USERNAME_PATTERN = contractConstraints.usernamePattern;
export const PASSWORD_PATTERN = contractConstraints.passwordPattern;
export const UUID_PATTERN = new RegExp(contractConstraints.uuidPattern);
export const validQuantity = (value: number): boolean =>
    Number.isInteger(value) &&
    value >= contractConstraints.addQuantity.minimum &&
    value <= contractConstraints.addQuantity.maximum;
export const formatPrice = (value: number): string =>
    Number.isFinite(value) ? value.toFixed(2) : '—';
export const stockLabel = (item: Product): string =>
    !Number.isFinite(item.stock)
        ? 'Stock unknown'
        : item.stock === 0
          ? 'Out of stock'
          : `${item.stock} in stock`;
export type Sort = 'default' | 'price-low' | 'price-high' | 'name';
export function sortProducts(items: readonly Product[], sort: Sort): Product[] {
    const result = [...items];
    if (sort === 'price-low') result.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') result.sort((a, b) => b.price - a.price);
    if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name));
    return result;
}
export function cartTotals(items: readonly CartItem[]) {
    return {
        units: items.reduce((n, x) => n + x.quantity, 0),
        subtotal: items.reduce((n, x) => n + Math.round(x.price * 100) * x.quantity, 0) / 100,
    };
}
export function normalizeUrl(value: string): string {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol))
        throw new Error('Use an http:// or https:// API URL.');
    if (url.username || url.password || url.search || url.hash)
        throw new Error('Enter a base URL without credentials, a query, or a fragment.');
    return url.href.replace(/\/+$/, '');
}
