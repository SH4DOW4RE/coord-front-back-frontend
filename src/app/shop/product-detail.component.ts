import { Component, input, output } from '@angular/core';
import type { Product } from '../api/models';
import { formatPrice, stockLabel, validQuantity } from '../shared/format';
@Component({ selector: 'app-product-detail', templateUrl: './product-detail.component.html' })
export class ProductDetailComponent {
    readonly product = input<Product | null>(null);
    readonly error = input('');
    readonly busy = input(false);
    readonly add = output<{ product: Product; quantity: number }>();
    readonly formatPrice = formatPrice;
    readonly stockLabel = stockLabel;
    addQuantity(product: Product, quantity: number) {
        if (validQuantity(quantity)) this.add.emit({ product, quantity });
    }
}
