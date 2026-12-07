'use client';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { api, errorText, useLoad } from '../lib/api';
import type { Tiekejas } from '../lib/types';
import { useAuth } from './AuthState';

type DraftService = { id: number; pavadinimas: string; tipas: string; kaina: string; trukmeMin: string; vieta: string; aprasymas: string };
const emptyForm = { pavadinimas: '', tipas: '', kaina: '', trukmeMin: '', vieta: '', aprasymas: '' };

/** Sukurti paslaugas – loop "kol yra paslaugų": add services to a draft list, then save them all at once. */
export function ServiceBatchForm() {
  const { user } = useAuth();
  const darbuotojas = user?.tipas === 'Darbuotojas';
  const { data: tiekejai } = useLoad<Tiekejas[]>(darbuotojas ? '/tiekejai' : null);
  const [tiekejasId, setTiekejasId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [drafts, setDrafts] = useState<DraftService[]>([]);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(0);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const addService = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.pavadinimas.trim() || !form.tipas.trim() || !form.kaina || !form.trukmeMin) { setError('Užpildykite visus privalomus laukus.'); return; }
    if (Number(form.kaina) <= 0) { setError('Kaina turi būti didesnė už 0.'); return; }
    setDrafts(current => [...current, { id: Date.now(), ...form }]);
    setForm(emptyForm); setError('');
  };

  const saveAll = async () => {
    if (darbuotojas && !tiekejasId) { setError('Pasirinkite tiekėją.'); return; }
    setBusy(true); setError('');
    try {
      await api('/paslaugos', { body: {
        tiekejasId: darbuotojas ? Number(tiekejasId) : null,
        paslaugos: drafts.map(d => ({ pavadinimas: d.pavadinimas, tipas: d.tipas, kaina: Number(d.kaina), trukmeMin: Number(d.trukmeMin), vieta: d.vieta || null, aprasymas: d.aprasymas || null })),
      } });
      setSaved(drafts.length);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (saved) return <div className="success-panel"><h2>Paslaugos sukurtos</h2><p>Į katalogą įtraukta paslaugų: {saved}.</p><Link className="button button-purple" href="/paslaugos">Grįžti į paslaugas →</Link></div>;
  return <div className="batch-layout"><form className="batch-form" onSubmit={addService}>
    {darbuotojas && <label>Tiekėjas<select value={tiekejasId} onChange={e => setTiekejasId(e.target.value)}><option value="">Pasirinkite…</option>{tiekejai?.map(t => <option key={t.id} value={t.id}>{t.pavadinimas}</option>)}</select></label>}
    <label>Paslaugos pavadinimas<input value={form.pavadinimas} onChange={set('pavadinimas')} /></label>
    <label>Paslaugos tipas<input value={form.tipas} onChange={set('tipas')} placeholder="pvz. Ceremonija, Transportas" /></label>
    <label>Kaina, €<input type="number" min="0.01" step="0.01" value={form.kaina} onChange={set('kaina')} /></label>
    <label>Trukmė, min.<input type="number" min="0" step="1" value={form.trukmeMin} onChange={set('trukmeMin')} /></label>
    <label>Vieta (adresas)<input value={form.vieta} onChange={set('vieta')} placeholder="Miestas, gatvė" /></label>
    <label>Aprašymas<textarea value={form.aprasymas} onChange={set('aprasymas')} /></label>
    {error && <p className="form-error">{error}</p>}
    <button className="button button-primary" type="submit">Pridėti į sąrašą</button>
  </form>
    <aside className="draft-services"><div><p className="section-kicker">Kuriamos paslaugos</p><h2>{drafts.length ? `Sąraše: ${drafts.length}` : 'Sąrašas tuščias'}</h2></div>{drafts.length > 0 ? <><div className="draft-list">{drafts.map((s, index) => <article key={s.id}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{s.pavadinimas}</strong><p>{s.tipas} · {s.trukmeMin} min.{s.vieta ? ` · ${s.vieta}` : ''}</p></div><b>{s.kaina} €</b><button type="button" onClick={() => setDrafts(current => current.filter(item => item.id !== s.id))}>Pašalinti</button></article>)}</div><button className="button button-purple" type="button" onClick={saveAll} disabled={busy}>{busy ? 'Įrašoma…' : 'Įrašyti paslaugas'}</button></> : <p className="draft-empty">Užpildykite formą ir pridėkite pirmą paslaugą.</p>}</aside></div>;
}
