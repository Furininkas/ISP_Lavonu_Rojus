'use client';
import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { DashboardCards, ErrorNote, Loading } from '../components/ui';
import { useLoad } from '../lib/api';
import { formatPrice } from '../lib/format';
import type { Kortele, Paslauga, TvarkarascioIrasas } from '../lib/types';

function Provider() {
  const { user } = useAuth();
  const { data: cards, error, loading } = useLoad<Kortele[]>('/suvestine');
  const { data: services } = useLoad<Paslauga[]>(user?.tiekejasId ? `/paslaugos?visos=true&tiekejasId=${user.tiekejasId}` : null);
  const { data: schedule } = useLoad<{ irasai: TvarkarascioIrasas[] }>('/tvarkarastis');
  return <section className="dashboard-page"><p className="section-kicker">Paskyra</p><h1>Tiekėjo erdvė</h1><p className="dashboard-intro">Čia galite valdyti savo paslaugas ir peržiūrėti artėjančius darbus.</p>
    <ErrorNote error={error} />{loading ? <Loading /> : cards && <DashboardCards cards={cards} />}
    <section className="dashboard-table"><div><h2>Artėjantys darbai</h2><span>30 dienų</span></div>
      {schedule?.irasai.slice(0, 5).map((e, i) => <article key={i}><b>{e.paslauga}</b><span>{e.data} {e.laikas ?? ''} · {e.vieta ?? '—'}</span><em>{e.velionis}</em></article>)}
      {schedule?.irasai.length === 0 && <article><span>Suplanuotų darbų nėra.</span></article>}
    </section>
    <section className="dashboard-table"><div><h2>Mano paslaugos</h2><Link href="/paslaugos/nauja">Kurti paslaugas →</Link></div>
      {services?.map(s => <article key={s.id}><b>{s.pavadinimas}{!s.busena && ' (paslėpta)'}</b><span>{s.tipas} · {formatPrice(s.kaina)}</span><em><Link href={`/paslaugos/${s.id}`}>Tvarkyti →</Link></em></article>)}
      {services?.length === 0 && <article><span>Paslaugų dar nesukūrėte.</span></article>}
    </section></section>;
}

export default function ProviderPage() { return <AppShell roles={['Tiekejas']}><Provider /></AppShell>; }
