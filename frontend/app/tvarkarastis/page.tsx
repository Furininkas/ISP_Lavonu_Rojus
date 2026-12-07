'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { ErrorNote, Loading } from '../components/ui';
import { useLoad } from '../lib/api';
import { todayIso } from '../lib/format';
import type { TvarkarascioIrasas } from '../lib/types';

/** Peržiūrėti tvarkaraštį – clients see their own services, suppliers theirs, employees everything. */
function Schedule() {
  const { user } = useAuth();
  const [nuo, setNuo] = useState(todayIso());
  const [iki, setIki] = useState(todayIso(30));
  const { data, error, loading } = useLoad<{ irasai: TvarkarascioIrasas[] }>(`/tvarkarastis?nuo=${nuo}&iki=${iki}`);
  return <><section className="app-heading"><div><p className="section-kicker">Tvarkaraštis</p><h1>Planuojami darbai</h1></div><p>Vienoje vietoje matomi artėjantys užsakymai ir paslaugų vykdymo laikas.</p></section>
    <div className="filter-bar"><label>Nuo<input type="date" value={nuo} onChange={e => setNuo(e.target.value)} /></label><label>Iki<input type="date" value={iki} onChange={e => setIki(e.target.value)} /></label>
      {user?.tipas === 'Darbuotojas' && <Link className="button button-primary" href={`/tvarkarastis/eksportas?nuo=${nuo}&iki=${iki}`}>Eksportuoti tvarkaraštį</Link>}</div>
    <ErrorNote error={error} />
    {loading ? <Loading /> : !data?.irasai.length ? <p className="notice">Pasirinktame laikotarpyje suplanuotų paslaugų nėra.</p> :
      <section className="schedule"><div className="schedule-head"><span>Data</span><span>Laikas</span><span>Paslauga</span><span>Vieta</span></div>
        {data.irasai.map((e, i) => <Link className="schedule-row" href={`/uzsakymai/${e.uzsakymasId}`} key={i}><span>{e.data}</span><span>{e.laikas ?? '—'}</span><span>{e.paslauga}<br /><small className="hint">{e.velionis} · {e.tiekejas}</small></span><span>{e.vieta ?? '—'}</span></Link>)}</section>}
  </>;
}

export default function SchedulePage() { return <AppShell><Schedule /></AppShell>; }
