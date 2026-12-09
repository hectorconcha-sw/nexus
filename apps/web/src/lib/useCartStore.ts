import { create } from 'zustand';
import { Cart, CartItem } from '@/types/cart';

interface CartState {
  isOpen: boolean;
  items: CartItem[];
  isLoading: boolean;
  isCheckingOut: boolean;
  openCart: () => void;
  closeCart: () => void;
  fetchCart: () => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  getTotal: () => number;
  checkout: () => Promise<boolean>; // 👈 Add this
}

export const useCartStore = create<CartState>((set, get) => ({
  isOpen: false,
  items: [],
  isLoading: false,
  isCheckingOut: false,
  openCart: () => set({ isOpen: true }),
  closeCart: () => set({ isOpen: false }),

  fetchCart: async () => {
    set({ isLoading: true });
    try {
      const res = await fetch('/api/cart');
      if (!res.ok) throw new Error('Failed to fetch cart');
      const data: Cart = await res.json();
      set({ items: data.items || [] });
    } catch (error) {
      console.error(error);
    } finally {
      set({ isLoading: false });
    }
  },

  removeItem: async (productId: string) => {
    const previousItems = get().items;
    set({ items: previousItems.filter((i) => i.productId !== productId) });
    try {
      const res = await fetch(`/api/cart/items/${productId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to remove item');
    } catch (error) {
      console.error(error);
      set({ items: previousItems });
    }
  },

  getTotal: () => {
    return get().items.reduce((total, item) => total + item.priceCents * item.quantity, 0);
  },

  // 👇 The Checkout Action
  checkout: async () => {
    const { items, getTotal } = get();
    if (items.length === 0) return false;

    set({ isCheckingOut: true });

    try {
      const orderId = crypto.randomUUID();

      const res = await fetch('/api/orders/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          amountCents: getTotal(),
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            name: i.name,
            priceCents: i.priceCents,
          })),
        }),
      });

      if (!res.ok) throw new Error('Checkout failed');

      // 👇 Tell the backend to empty the Redis cart
      await fetch('/api/cart', { method: 'DELETE' });

      // Clear local state
      set({ items: [], isOpen: false });
      return true;
    } catch (error) {
      console.error(error);
      return false;
    } finally {
      set({ isCheckingOut: false });
    }
  },
}));
