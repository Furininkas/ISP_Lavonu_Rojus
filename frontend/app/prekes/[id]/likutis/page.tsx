'use client';
import Link from 'next/link';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading } from '../../../components/ui';
import { useLoad } from '../../../lib/api';
import type { Likutis } from '../../../lib/types';

/** Skaičiuoti prekės likutį – stock minus quantities held by open orders. */
function Stock({ id }: { id: string }) {
  const { data: l, error, loading } = useLoad<Likutis>(`/prekes/${id}/likutis`);
  if (loading) return <Loading />;
  if (!l) return <ErrorNote error={error} />;
  return <section className="screen-form"><Link className="back-link" href={`/prekes/${id}`}>← Grįžti į prekę</Link><p className="section-kicker">Prekės likutis</p><h1>{l.pavadinimas}</h1>
    {l.pasibaige && <p className="notice stock-out">Prekės likutis pasibaigęs – laisvų vienetų nėra.</p>}
    <div className="status-grid"><article><p>Turimas kiekis</p><strong>{l.likutis} vnt.</strong></article><article><p>Rezervuota užsakymuose</p><strong>{l.rezervuota} vnt.</strong></article><article><p>Laisvas likutis</p><strong>{l.laisva} vnt.</strong></article></div>
    <Link className="button button-primary export-button" href="/prekes">Grįžti į katalogą</Link></section>;
}

export default function StockPage({ params }: { params: { id: string } }) { return <AppShell roles={['Darbuotojas', 'Tiekejas']}><Stock id={params.id} /></AppShell>; }
