'use client';
import Link from 'next/link';
import { AddToOrderButton } from '../../components/AddToOrderButton';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ProductPhoto } from '../../components/ProductCard';
import { Loading, NotFoundPanel } from '../../components/ui';
import { useLoad } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import type { Preke } from '../../lib/types';

/** Peržiūrėti prekę. */
function Detail({ id }: { id: string }) {
  const { user } = useAuth();
  const { data: p, loading } = useLoad<Preke>(`/prekes/${id}`);
  if (loading) return <Loading />;
  if (!p) return <NotFoundPanel text="Prekė nerasta" backHref="/prekes" backLabel="Į katalogą" />;
  const darbuotojas = user?.tipas === 'Darbuotojas';
  const matoLikuti = !!user; // Skaičiuoti prekės likutį – any signed-in Naudotojas
  return <><Link className="back-link" href="/prekes">← Visos prekės</Link><div className="two-column"><section className="detail-page">
    <ProductPhoto preke={p} className="detail-photo" />
    <p className="section-kicker">Prekė · {p.kategorija ?? 'Be kategorijos'}</p><h1>{p.pavadinimas}</h1><p className="detail-copy">{p.aprasas}</p>
    <div className="detail-panel"><div><span>Kaina</span><strong>{formatPrice(p.kaina)}</strong></div><div><span>Kategorija</span><strong>{p.kategorija ?? '—'}</strong></div><div><span>Spalva</span><strong>{p.spalva ?? '—'}</strong></div><div><span>Tiekėjas</span><strong>{p.tiekejas}</strong></div></div>
    <AddToOrderButton item={{ kind: 'preke', id: p.id, title: p.pavadinimas, price: p.kaina, meta: p.kategorija ?? 'Prekė' }} max={p.likutis} />
  </section>
    {matoLikuti && <aside className="detail-actions">{darbuotojas ? <><h2>Prekės valdymas</h2><p>Tvarkykite prekės duomenis ir sandėlio likutį.</p></> : <><h2>Prekės likutis</h2><p>Patikrinkite, kiek šios prekės yra sandėlyje.</p></>}<div className="action-links">
      {darbuotojas && <Link href={`/prekes/${p.id}/redaguoti`}>Redaguoti prekę</Link>}
      <Link href={`/prekes/${p.id}/likutis`}>Peržiūrėti likutį</Link>
      {darbuotojas && <Link href={`/prekes/${p.id}/salinti`}>Pašalinti prekę</Link>}
    </div></aside>}
  </div></>;
}

export default function ProductDetail({ params }: { params: { id: string } }) { return <AppShell auth={false}><Detail id={params.id} /></AppShell>; }
