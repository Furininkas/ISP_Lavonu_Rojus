'use client';
import { FormEvent, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ProductCard } from '../../components/ProductCard';
import { ErrorNote, Loading } from '../../components/ui';
import { api, errorText, useLoad } from '../../lib/api';
import type { Preke } from '../../lib/types';

/** Ieškoti prekės – name/description search with category, price and stock filters. */
function Search() {
  const { data: kategorijos } = useLoad<string[]>('/prekes/kategorijos');
  const [f, setF] = useState({ q: '', kategorija: '', kainaNuo: '', kainaIki: '', turimos: false });
  const [results, setResults] = useState<Preke[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (f.q.trim()) params.set('q', f.q.trim());
    if (f.kategorija) params.set('kategorija', f.kategorija);
    if (f.kainaNuo) params.set('kainaNuo', f.kainaNuo);
    if (f.kainaIki) params.set('kainaIki', f.kainaIki);
    if (f.turimos) params.set('turimos', 'true');
    setBusy(true); setError(null);
    try { setResults(await api<Preke[]>(`/prekes?${params}`)); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  return <section className="screen-form"><p className="section-kicker">Katalogas</p><h1>Prekių paieškos langas</h1><p className="screen-intro">Raskite katalogo prekę pagal pavadinimą ir pasirinktus filtrus.</p>
    <form className="no-print" onSubmit={submit}><div className="form-grid">
      <label className="full">Prekės pavadinimas<input value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder="pvz. žvakė" /></label>
      <label>Kategorija<select value={f.kategorija} onChange={e => setF({ ...f, kategorija: e.target.value })}><option value="">Visos</option>{kategorijos?.map(k => <option key={k}>{k}</option>)}</select></label>
      <label className="hint"><span><input type="checkbox" checked={f.turimos} onChange={e => setF({ ...f, turimos: e.target.checked })} /> Tik turimos sandėlyje</span></label>
      <label>Kaina nuo, €<input type="number" min={0} step="0.01" value={f.kainaNuo} onChange={e => setF({ ...f, kainaNuo: e.target.value })} /></label>
      <label>Kaina iki, €<input type="number" min={0} step="0.01" value={f.kainaIki} onChange={e => setF({ ...f, kainaIki: e.target.value })} /></label>
    </div><button className="button button-primary" type="submit" disabled={busy}>Ieškoti</button></form>
    <ErrorNote error={error} />
    {busy ? <Loading text="Ieškoma…" /> : results && (results.length === 0
      ? <article className="search-result"><h2>Prekių nerasta</h2><p>Pabandykite pakeisti paieškos žodį arba filtrus.</p></article>
      : <><p className="notice">Rasta prekių: {results.length}</p><section className="catalog-grid">{results.map((p, i) => <ProductCard preke={p} index={i} key={p.id} />)}</section></>)}
  </section>;
}

export default function SearchPage() { return <AppShell auth={false}><Search /></AppShell>; }
