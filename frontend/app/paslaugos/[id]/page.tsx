'use client';
import Link from 'next/link';
import { AddToOrderButton } from '../../components/AddToOrderButton';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { Loading, NotFoundPanel } from '../../components/ui';
import { useLoad } from '../../lib/api';
import { formatDuration, formatPrice } from '../../lib/format';
import type { Paslauga } from '../../lib/types';

/** Peržiūrėti paslaugą. */
function Detail({ id }: { id: string }) {
  const { user } = useAuth();
  const { data: p, loading } = useLoad<Paslauga>(`/paslaugos/${id}`);
  if (loading) return <Loading />;
  if (!p) return <NotFoundPanel text="Paslauga nerasta" backHref="/paslaugos" backLabel="Visos paslaugos" />;
  const canManage = user?.tipas === 'Darbuotojas' || (user?.tipas === 'Tiekejas' && user.tiekejasId === p.tiekejasId);
  return <><Link className="back-link" href="/paslaugos">← Visos paslaugos</Link><div className="two-column"><section className="detail-page">
    <p className="section-kicker">Paslauga · {p.tipas}</p><h1>{p.pavadinimas}</h1><p className="detail-copy">{p.aprasymas}</p>
    {!p.busena && <p className="notice">Ši paslauga šiuo metu neteikiama ir paslėpta iš katalogo.</p>}
    <div className="detail-panel"><div><span>Kaina</span><strong>{formatPrice(p.kaina)}</strong></div><div><span>Trukmė</span><strong>{formatDuration(p.trukmeMin)}</strong></div><div><span>Vieta</span><strong>{p.vieta ?? '—'}</strong></div><div><span>Tiekėjas</span><strong>{p.tiekejas}</strong></div></div>
    {p.busena && <AddToOrderButton item={{ kind: 'paslauga', id: p.id, title: p.pavadinimas, price: p.kaina, meta: p.tipas ?? 'Paslauga', vieta: p.vieta }} />}
  </section>
    {canManage && <aside className="detail-actions"><h2>Paslaugos valdymas</h2><p>Pasirinkite veiksmą paslaugos informacijai tvarkyti.</p><div className="action-links"><Link href={`/paslaugos/${p.id}/redaguoti`}>Redaguoti paslaugą</Link><Link href={`/paslaugos/${p.id}/salinti`}>Pašalinti paslaugą</Link></div></aside>}
  </div></>;
}

export default function ServiceDetail({ params }: { params: { id: string } }) { return <AppShell auth={false}><Detail id={params.id} /></AppShell>; }
