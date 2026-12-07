'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { ErrorNote, Loading, StatusBadge } from '../components/ui';
import { useLoad, useQueryParam } from '../lib/api';
import { busenaLabel, formatPrice } from '../lib/format';
import type { Busena, UzsakymoEilute } from '../lib/types';

function Orders() {
  const { user } = useAuth();
  const [busena, setBusena] = useState('');
  const { value: initial, ready } = useQueryParam('busena');
  useEffect(() => { if (initial) setBusena(initial); }, [initial]);
  const { data, error, loading } = useLoad<UzsakymoEilute[]>(ready ? `/uzsakymai${busena ? `?busena=${busena}` : ''}` : null);
  const staff = user?.tipas !== 'Klientas';
  return <><section className="app-heading"><div><p className="section-kicker">Užsakymai</p><h1>Užsakymų langas</h1></div><p>{staff ? 'Užsakymai, kuriuose yra jūsų tvarkomos prekės ar paslaugos.' : 'Peržiūrėkite užsakymo informaciją, redaguokite duomenis arba parenkite pirkėjo sąskaitą.'}</p></section>
    <div className="filter-bar"><label>Būsena<select value={busena} onChange={e => setBusena(e.target.value)}><option value="">Visos</option>{(Object.keys(busenaLabel) as Busena[]).map(b => <option key={b} value={b}>{busenaLabel[b]}</option>)}</select></label>
      {user?.tipas === 'Klientas' && <Link className="button button-primary" href="/paslaugos">Kurti užsakymą</Link>}</div>
    <ErrorNote error={error} />
    {loading ? <Loading /> : data?.length === 0 ? <p className="notice">Užsakymų nėra.</p> :
      <section className="data-list">{data?.map(u => <article className="data-row" key={u.id}><div><h2>Užsakymas #{u.numeris} <StatusBadge busena={u.busena} /></h2><p>{u.data} · {u.velionis}{staff ? ` · klientas ${u.klientas}` : ''} · {u.prekiu} prek. · {u.paslaugu} pasl. · {formatPrice(u.suma)}{u.artimiausiaData ? ` · paslaugos nuo ${u.artimiausiaData}` : ''}</p></div><Link href={`/uzsakymai/${u.id}`}>Atidaryti →</Link></article>)}</section>}
  </>;
}

export default function OrdersPage() { return <AppShell><Orders /></AppShell>; }
