import { Component, input, output } from '@angular/core';
import type { Product } from '../api/models';
import { formatPrice, stockLabel } from '../shared/format';
@Component({selector:'app-product-card', templateUrl:'./product-card.component.html', styles: [':host { display: flex; min-width: 0; } .product-card { width: 100%; }']})
export class ProductCardComponent {
  readonly product = input.required<Product>();
  readonly tone = input(0);
  readonly busy = input(false);
  readonly details = output<string>();
  readonly add = output<Product>();
  readonly formatPrice = formatPrice;
  readonly stockLabel = stockLabel;
}
