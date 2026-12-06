'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from './AuthState';
import { useCart, type CartItem } from './CartState';

/** Shown to visitors and clients only – staff and suppliers do not place orders. */
export function AddToOrderButton({ item, max }: { item: Omit<CartItem, 'key' | 'kiekis'>; max?: number }) {
  const { addItem } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [kiekis, setKiekis] = useState(1);
  if (user && user.tipas !== 'Klientas') return null;
  if (max !== undefined && max <= 0) return <p className="stock-out">Šiuo metu prekės nėra sandėlyje.</p>;
  return <div className="form-actions">
    {item.kind === 'preke' && <label className="hint">Kiekis <input className="qty-input" type="number" min={1} max={max} value={kiekis} onChange={e => setKiekis(Math.max(1, Number(e.target.value) || 1))} /></label>}
    <button className="button button-primary" type="button" onClick={() => { addItem(item, kiekis); router.push('/krepselis'); }}>Pridėti į užsakymą <span>→</span></button>
  </div>;
}
