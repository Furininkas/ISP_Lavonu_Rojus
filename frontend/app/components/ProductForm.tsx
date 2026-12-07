'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { api, errorText, useLoad } from '../lib/api';
import type { Preke, Tiekejas } from '../lib/types';
import { ErrorNote, SuccessPanel, suPranesimu } from './ui';
import { useRouter } from 'next/navigation';

/** Shared form for Sukurti prekę / Redaguoti prekę (employee only). */
export function ProductForm({ preke }: { preke?: Preke }) {
  const router = useRouter();
  const { data: tiekejai } = useLoad<Tiekejas[]>('/tiekejai');
  const { data: kategorijos } = useLoad<string[]>('/prekes/kategorijos');
  const [f, setF] = useState({
    pavadinimas: preke?.pavadinimas ?? '', kategorija: preke?.kategorija ?? '', kaina: preke ? String(preke.kaina) : '',
    likutis: preke ? String(preke.likutis) : '0', spalva: preke?.spalva ?? '', aprasas: preke?.aprasas ?? '',
    tiekejasId: preke ? String(preke.tiekejasId) : '',
  });
  const [failas, setFailas] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!f.tiekejasId && tiekejai?.length) setF(x => ({ ...x, tiekejasId: String(tiekejai[0].id) })); }, [tiekejai, f.tiekejasId]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const body = { pavadinimas: f.pavadinimas, kategorija: f.kategorija || null, kaina: Number(f.kaina), likutis: Number(f.likutis), spalva: f.spalva || null, aprasas: f.aprasas || null, tiekejasId: Number(f.tiekejasId) };
    try {
      const { id } = preke ? await api<{ id: number }>(`/prekes/${preke.id}`, { method: 'PUT', body }) : await api<{ id: number }>('/prekes', { body });
      if (failas) {
        const form = new FormData();
        form.append('failas', failas);
        await api(`/prekes/${id}/nuotrauka`, { form });
      }
      router.push(suPranesimu(`/prekes/${id}`, preke ? 'Prekės duomenys atnaujinti.' : 'Prekė sukurta.'));
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (savedId) return <SuccessPanel title={preke ? 'Prekė atnaujinta' : 'Prekė sukurta'} text="Prekės duomenys sėkmingai išsaugoti." href={`/prekes/${savedId}`} label="Peržiūrėti prekę" />;
  return <form onSubmit={submit}><div className="form-grid">
    <label className="full">Prekės pavadinimas<input value={f.pavadinimas} onChange={set('pavadinimas')} required /></label>
    <label>Kategorija<input list="kategorijos" value={f.kategorija} onChange={set('kategorija')} /><datalist id="kategorijos">{kategorijos?.map(k => <option key={k} value={k} />)}</datalist></label>
    <label>Tiekėjas<select value={f.tiekejasId} onChange={set('tiekejasId')} required>{tiekejai?.map(t => <option key={t.id} value={t.id}>{t.pavadinimas}</option>)}</select></label>
    <label>Kaina, €<input type="number" min="0.01" step="0.01" value={f.kaina} onChange={set('kaina')} required /></label>
    <label>Kiekis sandėlyje<input type="number" min="0" step="1" value={f.likutis} onChange={set('likutis')} required /></label>
    <label>Spalva<input value={f.spalva} onChange={set('spalva')} /></label>
    <label>Nuotrauka <span className="hint">(JPG, PNG, WEBP iki 5 MB)</span><input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={e => setFailas(e.target.files?.[0] ?? null)} /></label>
    <label className="full">Aprašymas<textarea value={f.aprasas} onChange={set('aprasas')} /></label>
  </div><ErrorNote error={error} />
    <div className="form-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saugoma…' : 'Išsaugoti prekę →'}</button><Link className="button button-plain" href={preke ? `/prekes/${preke.id}` : '/prekes'}>Atšaukti</Link></div></form>;
}
