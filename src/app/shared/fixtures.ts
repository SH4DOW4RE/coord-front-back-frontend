import type { Product, User, CartItem } from '../api/models';
export const USER: User = { uuid: '27463fb9-feaf-4a30-a942-35b37ea541d4', username: 'bob_123' };
export const PRODUCTS: Product[] = [
    {
        uuid: '4b95dd13-708d-4419-b2e2-c7520a11d1a1',
        seller: USER,
        name: 'Hoodie',
        images: [],
        stock: 10,
        price: 39.95,
        sizes: ['M', 'L'],
        colors: ['black'],
    },
    {
        uuid: '4b95dd13-708d-4419-b2e2-c7520a11d1a2',
        seller: USER,
        name: 'T-Shirt',
        images: [],
        stock: 4,
        price: 12.5,
        sizes: ['S', 'M'],
        colors: ['blue'],
    },
    {
        uuid: '4b95dd13-708d-4419-b2e2-c7520a11d1a3',
        seller: USER,
        name: 'Jeans',
        images: [],
        stock: 7,
        price: 60,
        sizes: ['M'],
        colors: ['gray'],
    },
];
export const CART: CartItem[] = [
    { ...PRODUCTS[0], quantity: 2 },
    { ...PRODUCTS[1], quantity: 1 },
];
