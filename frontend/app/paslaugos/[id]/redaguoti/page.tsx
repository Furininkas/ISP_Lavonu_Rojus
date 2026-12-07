'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading, NotFoundPanel, SuccessPanel } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import type { Paslauga } from '../../../lib/types';

/** Redaguoti paslaugą. */
function Edit({ id }: { id: string }) {
  const { data, loading } = useLoad<Paslauga>(`/paslaugos/${id}`);
  const [f, setF] = useState({ pavadinimas: '', tipas: '', kaina: '', trukmeMin: '', vieta: '', aprasymas: '', busena: true });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF({ pavadinimas: data.pavadinimas, tipas: data.tipas ?? '', kaina: String(data.kaina), trukmeMin: String(data.trukmeMin), vieta: data.vieta ?? '', aprasymas: data.aprasymas ?? '', busena: data.busena }); }, [data]);
  const set = (k: 'pavadinimas' | 'tipas' | 'kaina' | 'trukmeMin' | 'vieta' | 'aprasymas') => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api(`/paslaugos/${id}`, { method: 'PUT', body: { pavadinimas: f.pavadinimas, tipas: f.tipas, kaina: Number(f.kaina), trukmeMin: Number(f.trukmeMin), vieta: f.vieta || null, aprasymas: f.aprasymas || null, busena: f.busena } });
      setSaved(true);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <Loading />;
  if (!data) return <NotFoundPanel text="Paslauga nerasta" backHref="/paslaugos" backLabel="Visos paslaugos" />;
  return <section className="screen-form"><Link className="back-link" href={`/paslaugos/${id}`}>← Grįžti į paslaugą</Link><p className="section-kicker">Informacija</p><h1>Paslaugos redagavimo forma</h1><p className="screen-intro">Pakeiskite paslaugos informaciją ir išsaugokite atnaujinimą.</p>
    {saved ? <SuccessPanel title="Paslauga atnaujinta" text="Pakeitimai sėkmingai išsaugoti." href={`/paslaugos/${id}`} label="Peržiūrėti paslaugą" /> :
      <form onSubmit={submit}><div className="form-grid">
        <label className="full">Paslaugos pavadinimas<input value={f.pavadinimas} onChange={set('pavadinimas')} required /></label>
        <label>Tipas<input value={f.tipas} onChange={set('tipas')} required /></label>
        <label>Kaina, €<input type="number" min="0.01" step="0.01" value={f.kaina} onChange={set('kaina')} required /></label>
        <label>Trukmė, min.<input type="number" min="0" step="1" value={f.trukmeMin} onChange={set('trukmeMin')} required /></label>
        <label>Vieta<input value={f.vieta} onChange={set('vieta')} /></label>
        <label className="full">Aprašymas<textarea value={f.aprasymas} onChange={set('aprasymas')} /></label>
        <label className="hint full"><span><input type="checkbox" checked={f.busena} onChange={e => setF({ ...f, busena: e.target.checked })} /> Paslauga teikiama (matoma kataloge)</span></label>
      </div><ErrorNote error={error} /><div className="form-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saugoma…' : 'Išsaugoti pakeitimus →'}</button><Link className="button button-plain" href={`/paslaugos/${id}`}>Atšaukti</Link></div></form>}
  </section>;
}

export default function EditServicePage({ params }: { params: { id: string } }) { return <AppShell roles={['Darbuotojas', 'Tiekejas']}><Edit id={params.id} /></AppShell>; }
