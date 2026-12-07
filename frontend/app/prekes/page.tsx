'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { ProductCard } from '../components/ProductCard';
import { ErrorNote, Loading } from '../components/ui';
import { useLoad } from '../lib/api';
import type { Preke } from '../lib/types';

/** Peržiūrėti prekes – catalogue with an optional category filter. */
function Catalogue() {
  const { user } = useAuth();
  const [kategorija, setKategorija] = useState('');
  const { data: kategorijos } = useLoad<string[]>('/prekes/kategorijos');
  const { data: prekes, error, loading } = useLoad<Preke[]>(`/prekes${kategorija ? `?kategorija=${encodeURIComponent(kategorija)}` : ''}`);
  return <><section className="app-heading"><div><p className="section-kicker">Katalogo langas</p><h1>Prekių katalogas</h1></div><p>Ieškokite prekių, filtruokite katalogą arba tvarkykite pasirinktos prekės informaciją.</p></section>
    <div className="filter-bar">
      <label>Kategorija<select value={kategorija} onChange={e => setKategorija(e.target.value)}><option value="">Visos kategorijos</option>{kategorijos?.map(k => <option key={k}>{k}</option>)}</select></label>
      <Link className="button button-primary" href="/prekes/paieska">Ieškoti prekės</Link>
      {user?.tipas === 'Darbuotojas' && <Link className="button button-plain" href="/prekes/nauja">Kurti prekę</Link>}
    </div>
    <ErrorNote error={error} />
    {loading ? <Loading /> : prekes?.length === 0 ? <p className="notice">Šioje kategorijoje prekių nėra.</p> :
      <section className="catalog-grid">{prekes?.map((p, i) => <ProductCard preke={p} index={i} key={p.id} />)}</section>}
  </>;
}

export default function ProductsPage() { return <AppShell auth={false}><Catalogue /></AppShell>; }
