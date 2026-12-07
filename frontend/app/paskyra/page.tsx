'use client';
import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { DashboardCards, ErrorNote, Loading, StatusBadge } from '../components/ui';
import { useLoad } from '../lib/api';
import type { Kortele, UzsakymoEilute } from '../lib/types';

function Account() {
  const { logout } = useAuth();
  const { data: cards, error, loading } = useLoad<Kortele[]>('/suvestine');
  const { data: orders } = useLoad<UzsakymoEilute[]>('/uzsakymai');
  return <section className="dashboard-page"><p className="section-kicker">Paskyra</p><h1>Mano paskyra</h1><p className="dashboard-intro">Čia rasite savo užsakymus, priminimus ir asmeninę informaciją.</p>
    <ErrorNote error={error} />{loading ? <Loading /> : cards && <DashboardCards cards={cards} />}
    <section className="dashboard-table"><div><h2>Naujausi užsakymai</h2><span>{orders?.length ?? 0} iš viso</span></div>
      {orders?.slice(0, 4).map(o => <article key={o.id}><b>Užsakymas #{o.numeris} <StatusBadge busena={o.busena} /></b><span>{o.velionis}{o.artimiausiaData ? ` · paslaugos nuo ${o.artimiausiaData}` : ''}</span><em><Link href={`/uzsakymai/${o.id}`}>Peržiūrėti →</Link></em></article>)}
      {orders?.length === 0 && <article><span>Užsakymų dar nėra.</span></article>}
    </section>
    <div className="form-actions"><Link className="dashboard-action" href="/paskyra/priminimai">Peržiūrėti priminimus →</Link><button className="button button-purple" type="button" onClick={logout}>Atsijungti →</button></div></section>;
}

export default function AccountPage() { return <AppShell roles={['Klientas']}><Account /></AppShell>; }
