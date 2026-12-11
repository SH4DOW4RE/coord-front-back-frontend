import { Component, computed, input, output } from '@angular/core';
import type { CartItem, User } from '../api/models';
import { cartTotals, formatPrice, validQuantity } from '../shared/format';
@Component({ selector: 'app-cart', templateUrl: './cart.component.html' })
export class CartComponent {
    readonly items = input<readonly CartItem[]>([]);
    readonly user = input<User | null>(null);
    readonly loading = input(false);
    readonly error = input('');
    readonly busy = input(false);
    readonly refresh = output<void>();
    readonly details = output<string>();
    readonly update = output<{ index: number; quantity: number }>();
    readonly remove = output<number>();
    readonly clear = output<void>();
    readonly formatPrice = formatPrice;
    readonly totals = computed(() => cartTotals(this.items()));
    readonly summary = computed(
        () =>
            `${this.items().length} product${this.items().length === 1 ? '' : 's'} · ${this.totals().units} unit${this.totals().units === 1 ? '' : 's'} · Subtotal: ${formatPrice(this.totals().subtotal)} (currency unspecified)`,
    );
    readonly message = computed(() =>
        this.loading()
            ? 'Loading cart...'
            : this.error() ||
              (this.items().length ? '' : 'Your cart is empty. There are no items to manage.'),
    );
    updateQuantity(index: number, quantity: number) {
        if (validQuantity(quantity)) this.update.emit({ index, quantity });
    }
}
