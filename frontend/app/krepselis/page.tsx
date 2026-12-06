'use client';

import Link from 'next/link';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { useAuth } from '../components/AuthState';
import { useCart } from '../components/CartState';
import { formatPrice } from '../lib/format';

export default function CartPage() {
  const { items, removeItem, setQuantity } = useCart();
  const { user } = useAuth();
  const total = items.reduce((sum, item) => sum + item.price * item.kiekis, 0);
  const next = user ? '/uzsakymas' : '/prisijungti?next=/uzsakymas';
  return <><SiteHeader /><main className="container cart-page"><p className="section-kicker">Jūsų užsakymas</p><h1>Jūsų pasirinkimai</h1>{items.length === 0 ? <div className="empty-state"><p>Kol kas nieko neįtraukėte.</p><Link className="button button-purple" href="/paslaugos">Peržiūrėti paslaugas →</Link></div> : <><div className="cart-list">{items.map(item => <article key={item.key}><div><p>{item.kind === 'preke' ? 'Prekė' : 'Paslauga'}</p><h2>{item.title}</h2><span>{item.meta} · {formatPrice(item.price)} / vnt. · <input className="qty-input" type="number" min={1} value={item.kiekis} aria-label="Kiekis" onChange={e => setQuantity(item.key, Number(e.target.value) || 1)} /></span></div><strong>{formatPrice(item.price * item.kiekis)}</strong><button onClick={() => removeItem(item.key)}>Pašalinti</button></article>)}</div><div className="cart-total"><span>Iš viso</span><strong>{formatPrice(total)}</strong><Link className="button button-primary" href={next}>{user ? 'Tęsti užsakymą →' : 'Prisijungti ir tęsti →'}</Link></div>{user && user.tipas !== 'Klientas' && <p className="notice">Užsakymus gali pateikti tik klientų paskyros.</p>}</>}</main><SiteFooter /></>;
}
