'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading, suPranesimu } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import { formatPrice } from '../../../lib/format';
import type { KategorijosInfo, OptimizavimoForma, OptimizavimoRezultatas, Variantas } from '../../../lib/types';

/**
 * Optimizuoti užsakymo kainą (sequence diagram): the client enters a budget and picks goods categories /
 * service types; the system builds combinations within the budget and offers two variants, or – when none
 * fits – the variant with the minimal possible sum. The chosen variant is put into the order.
 */
function Optimise({ id }: { id: string }) {
  const router = useRouter();
  const { data: forma, error: loadError, loading } = useLoad<OptimizavimoForma>(`/uzsakymai/${id}/optimizavimas`);
  const [biudzetas, setBiudzetas] = useState('');
  const [kategorijos, setKategorijos] = useState<Set<string>>(new Set());
  const [tipai, setTipai] = useState<Set<string>>(new Set());
  const [rezultatas, setRezultatas] = useState<OptimizavimoRezultatas | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!forma) return;
    setBiudzetas(forma.biudzetas != null ? String(forma.biudzetas) : '');
    setKategorijos(new Set(forma.prekiuKategorijos.filter(k => k.uzsakyme).map(k => k.pavadinimas)));
    setTipai(new Set(forma.paslauguTipai.filter(k => k.uzsakyme).map(k => k.pavadinimas)));
  }, [forma]);

  if (loading) return <Loading />;
  if (!forma) return <ErrorNote error={loadError} />;

  const optimizuoti = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null); setRezultatas(null);
    try {
      setRezultatas(await api<OptimizavimoRezultatas>(`/uzsakymai/${id}/optimizavimas`, {
        body: { biudzetas: biudzetas === '' ? null : Number(biudzetas), prekiuKategorijos: [...kategorijos], paslauguTipai: [...tipai] },
      }));
    } catch (err) { setError(errorText(err)); }
    setBusy(false);
  };

  const pasirinkti = async (v: Variantas) => {
    setBusy(true); setError(null);
    try {
      await api(`/uzsakymai/${id}/optimizavimas/taikyti`, {
        body: { biudzetas: Number(biudzetas), prekes: v.eilutes.filter(e => e.tipas === 'preke').map(e => e.id), paslaugos: v.eilutes.filter(e => e.tipas === 'paslauga').map(e => e.id) },
      });
      router.push(suPranesimu(`/uzsakymai/${id}`, `Užsakymui pritaikytas variantas „${v.pavadinimas}“.`));
    } catch (err) { setError(errorText(err)); setBusy(false); }
  };

  const toggle = (set: Set<string>, update: (s: Set<string>) => void, name: string) => {
    const n = new Set(set); if (n.has(name)) n.delete(name); else n.add(name); update(n);
  };
  const group = (title: string, items: KategorijosInfo[], set: Set<string>, update: (s: Set<string>) => void) =>
    <fieldset><legend>{title}</legend>
      {items.length === 0 && <p className="hint">Nėra prieinamų.</p>}
      {items.map(k => <label key={k.pavadinimas}><input type="checkbox" checked={set.has(k.pavadinimas)} onChange={() => toggle(set, update, k.pavadinimas)} />
        <span>{k.pavadinimas} <span className="hint">· {k.kiekis} vnt. · nuo {formatPrice(k.nuoKainos)}</span></span></label>)}
    </fieldset>;

  return <section className="screen-form" style={{ maxWidth: 960 }}><Link className="back-link" href={`/uzsakymai/${id}`}>← Grįžti į užsakymą</Link>
    <p className="section-kicker">Užsakymo optimizavimas</p><h1>Optimizuoti kainą</h1>
    <p className="screen-intro">Įveskite biudžetą ir pasirinkite prekių kategorijas bei paslaugų tipus. Sistema sudarys derinius (po vieną prekę ar paslaugą iš kiekvienos kategorijos), kurių suma neviršija biudžeto. Dabartinė užsakymo suma – {formatPrice(forma.suma)}.</p>
    <form onSubmit={optimizuoti}>
      <label>Biudžetas, €<input type="number" min="0" step="0.01" value={biudzetas} onChange={e => setBiudzetas(e.target.value)} placeholder="Pvz. 500" /></label>
      <div className="category-picker">{group('Prekių kategorijos', forma.prekiuKategorijos, kategorijos, setKategorijos)}{group('Paslaugų tipai', forma.paslauguTipai, tipai, setTipai)}</div>
      <ErrorNote error={error} />
      <button className="button button-primary" type="submit" disabled={busy}>{busy && !rezultatas ? 'Skaičiuojama…' : 'Optimizuoti'}</button>
    </form>

    {rezultatas && <>
      {rezultatas.rasta
        ? <p className="notice notice-ok" style={{ marginTop: 28 }}>Rasti derinių variantai, telpantys į {formatPrice(rezultatas.biudzetas)} biudžetą. Pasirinkite vieną.</p>
        : <p className="notice" style={{ marginTop: 28 }}>Į {formatPrice(rezultatas.biudzetas)} biudžetą telpančių derinių nėra. Minimali galima suma pasirinktoms kategorijoms – <b>{formatPrice(rezultatas.minimaliSuma)}</b>.</p>}
      <div className="variant-grid">{rezultatas.variantai.map(v => <article className="variant-card" key={v.pavadinimas}>
        <h2>{v.pavadinimas}</h2><span className="variant-sum">{formatPrice(v.suma)}</span>
        {rezultatas.rasta && <span className="hint">Biudžeto lieka {formatPrice(rezultatas.biudzetas - v.suma)}</span>}
        <ul>{v.eilutes.map(e => <li key={e.tipas + e.id}><span>{e.pavadinimas}<br /><span className="hint">{e.kategorija}{e.tiekejas ? ` · ${e.tiekejas}` : ''}</span></span><b>{formatPrice(e.kaina)}</b></li>)}</ul>
        <button className="button button-primary" type="button" disabled={busy} onClick={() => pasirinkti(v)}>Pasirinkti šį variantą</button>
      </article>)}</div>
      <p className="hint">Pasirinkus variantą, užsakyme pasirinktų kategorijų eilutės pakeičiamos varianto prekėmis ir paslaugomis (po 1 vnt.). Paslaugos data, laikas ir vieta išlaikomi. Kitos eilutės nesikeičia.</p>
    </>}
  </section>;
}

export default function OptimisationPage({ params }: { params: { id: string } }) { return <AppShell><Optimise id={params.id} /></AppShell>; }
