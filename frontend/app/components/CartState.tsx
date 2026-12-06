'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type CartItem = {
  key: string; kind: 'preke' | 'paslauga'; id: number; title: string; price: number; meta: string; kiekis: number;
  vieta?: string | null;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  addItem: (item: Omit<CartItem, 'key' | 'kiekis'>, kiekis?: number) => void;
  setQuantity: (key: string, kiekis: number) => void;
  removeItem: (key: string) => void;
  clearItems: () => void;
};

const STORAGE_KEY = 'lr-krepselis';
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // the cart survives page reloads; storage may be unavailable (private mode), so failures are ignored
  useEffect(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) setItems(JSON.parse(raw)); } catch { /* ignore */ }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
  }, [items, hydrated]);

  const addItem = useCallback((item: Omit<CartItem, 'key' | 'kiekis'>, kiekis = 1) => setItems(current => {
    const key = `${item.kind}-${item.id}`;
    const existing = current.find(x => x.key === key);
    if (existing) return current.map(x => x.key === key ? { ...x, kiekis: x.kiekis + kiekis } : x);
    return [...current, { ...item, key, kiekis }];
  }), []);
  const setQuantity = useCallback((key: string, kiekis: number) =>
    setItems(current => current.map(x => x.key === key ? { ...x, kiekis: Math.max(1, kiekis) } : x)), []);
  const removeItem = useCallback((key: string) => setItems(current => current.filter(x => x.key !== key)), []);
  const clearItems = useCallback(() => setItems([]), []);
  const count = items.reduce((s, x) => s + x.kiekis, 0);
  const value = useMemo(() => ({ items, count, addItem, setQuantity, removeItem, clearItems }), [items, count, addItem, setQuantity, removeItem, clearItems]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() { const context = useContext(CartContext); if (!context) throw new Error('useCart must be used inside CartProvider'); return context; }
