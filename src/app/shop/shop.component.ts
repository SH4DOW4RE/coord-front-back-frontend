import { Component, computed, input, output, signal } from '@angular/core';
import type { Product } from '../api/models';
import { sortProducts } from '../shared/format';
import type { Sort } from '../shared/format';
import { ProductCardComponent } from './product-card.component';
@Component({
    selector: 'app-shop',
    imports: [ProductCardComponent],
    templateUrl: './shop.component.html',
})
export class ShopComponent {
    readonly products = input<readonly Product[]>([]);
    readonly query = input('');
    readonly loading = input(false);
    readonly error = input('');
    readonly busy = input(false);
    readonly refresh = output<void>();
    readonly searchRequested = output<string>();
    readonly details = output<string>();
    readonly add = output<Product>();
    readonly sort = signal<Sort>('default');
    readonly sorted = computed(() => sortProducts(this.products(), this.sort()));
    readonly summary = computed(() =>
        this.loading()
            ? 'Loading products...'
            : this.error()
              ? 'Unable to load products'
              : `${this.products().length} product${this.products().length === 1 ? '' : 's'}${this.query() ? ` matching “${this.query()}”` : ''} · Prices shown without a currency symbol`,
    );
    readonly message = computed(() =>
        this.loading()
            ? 'Loading products...'
            : this.error() ||
              (this.products().length
                  ? ''
                  : this.query()
                    ? `No products found for “${this.query()}”.`
                    : 'No products are available yet.'),
    );
    setSort(value: string) {
        if (['default', 'price-low', 'price-high', 'name'].includes(value)) {
            this.sort.set(value as Sort);
        }
    }
}
