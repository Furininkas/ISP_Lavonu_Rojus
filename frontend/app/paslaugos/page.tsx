'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { ErrorNote, Loading } from '../components/ui';
import { useLoad } from '../lib/api';
import { formatDuration, formatPrice } from '../lib/format';
import type { Paslauga } from '../lib/types';

function Services() {
  const { user } = useAuth();
  const manager = user?.tipas === 'Darbuotojas' || user?.tipas === 'Tiekejas';
  const [tipas, setTipas] = useState('');
  const [tikMano, setTikMano] = useState(false);
  const { data, error, loading } = useLoad<Paslauga[]>(`/paslaugos${manager ? '?visos=true' : ''}`);
  const tipai = useMemo(() => Array.from(new Set((data ?? []).map(p => p.tipas).filter(Boolean))) as string[], [data]);
  const list = (data ?? []).filter(p => (!tipas || p.tipas === tipas) && (!tikMano || p.tiekejasId === user?.tiekejasId));
  return <><section className="app-heading"><div><p className="section-kicker">Paslaugų sąrašo langas</p><h1>Paslaugos</h1></div><p>Peržiūrėkite paslaugos informaciją{manager ? ' arba sukurkite naujas paslaugas' : ''}.</p></section>
    <div className="filter-bar">
      <label>Tipas<select value={tipas} onChange={e => setTipas(e.target.value)}><option value="">Visi tipai</option>{tipai.map(t => <option key={t}>{t}</option>)}</select></label>
      {user?.tipas === 'Tiekejas' && <label className="hint"><span><input type="checkbox" checked={tikMano} onChange={e => setTikMano(e.target.checked)} /> Tik mano paslaugos</span></label>}
      {manager && <Link className="button button-primary" href="/paslaugos/nauja">Kurti paslaugas</Link>}
    </div>
    <ErrorNote error={error} />
    {loading ? <Loading /> : list.length === 0 ? <p className="notice">Paslaugų nerasta.</p> :
      <section className="catalog-grid">{list.map((p, i) => <article className="catalog-card" key={p.id}><span>{String(i + 1).padStart(2, '0')}</span><p className="card-meta">{p.tipas} · {formatDuration(p.trukmeMin)}{!p.busena && ' · paslėpta'}</p><h2>{p.pavadinimas}</h2><p>{p.aprasymas}</p><strong>{formatPrice(p.kaina)}</strong><p className="hint">{p.tiekejas}{p.vieta ? ` · ${p.vieta}` : ''}</p><Link href={`/paslaugos/${p.id}`}>Peržiūrėti paslaugą <span>→</span></Link></article>)}</section>}
  </>;
}

export default function ServicesPage() { return <AppShell auth={false}><Services /></AppShell>; }
