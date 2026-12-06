'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading, SuccessPanel } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import { formatPrice } from '../../../lib/format';
import type { Optimizavimas } from '../../../lib/types';

/** Optimizuoti užsakymo kainą – cheaper alternatives in the same category/type, chosen to fit the budget. */
function Optimise({ id }: { id: string }) {
  const { data: o, error: loadError, loading } = useLoad<Optimizavimas>(`/uzsakymai/${id}/optimizavimas`);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (o) setSelected(new Set(o.pasiulymai.map((_, i) => i))); }, [o]);

  if (loading) return <Loading />;
  if (!o) return <ErrorNote error={loadError} />;
  if (done) return <SuccessPanel title="Pakeitimai pritaikyti" text="Užsakymas atnaujintas pigesnėmis alternatyvomis." href={`/uzsakymai/${id}`} label="Grįžti į užsakymą" />;

  const chosen = o.pasiulymai.filter((_, i) => selected.has(i));
  const saving = chosen.reduce((s, p) => s + p.sutaupoma, 0);
  const apply = async () => {
    setBusy(true); setError(null);
    try { await api(`/uzsakymai/${id}/optimizavimas`, { body: { pakeitimai: chosen.map(p => ({ tipas: p.tipas, eilutesId: p.eilutesId, naujasId: p.naujasId })) } }); setDone(true); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  };
  const toggle = (i: number) => setSelected(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return <section className="screen-form"><Link className="back-link" href={`/uzsakymai/${id}`}>← Grįžti į užsakymą</Link><p className="section-kicker">Užsakymo optimizavimas</p><h1>Biudžeto pasiūlymas</h1>
    <div className="status-grid"><article><p>Dabartinė suma</p><strong>{formatPrice(o.suma)}</strong></article><article><p>Biudžetas</p><strong>{o.biudzetas != null ? formatPrice(o.biudzetas) : 'Nenurodytas'}</strong></article><article><p>Po pakeitimų</p><strong>{formatPrice(o.suma - saving)}</strong></article></div>
    {o.pasiulymai.length === 0 ? <div className="success-panel"><h2>{o.biudzetas != null && o.suma <= o.biudzetas ? 'Užsakymas telpa į biudžetą' : 'Pigesnių alternatyvų nerasta'}</h2><p>{o.biudzetas != null && o.suma <= o.biudzetas ? 'Keisti nieko nereikia.' : 'Toje pačioje kategorijoje pigesnių prekių ar paslaugų nėra.'}</p></div> : <>
      {!o.biudzetasPasiektas && o.biudzetas != null && <p className="notice">Net pritaikius visus pasiūlymus biudžetas būtų viršytas {formatPrice(o.galimaSuma - o.biudzetas)}.</p>}
      <div className="table-wrap"><table className="data-table"><thead><tr><th /><th>Dabar</th><th>Siūloma</th><th className="num">Kiekis</th><th className="num">Sutaupoma</th></tr></thead><tbody>
        {o.pasiulymai.map((p, i) => <tr key={i}><td><input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} aria-label="Taikyti" /></td><td>{p.dabartinis}<br /><span className="hint">{formatPrice(p.dabartineKaina)}</span></td><td>{p.naujas}<br /><span className="hint">{formatPrice(p.naujaKaina)}</span></td><td className="num">{p.kiekis}</td><td className="num">{formatPrice(p.sutaupoma)}</td></tr>)}
      </tbody><tfoot><tr className="table-foot"><td colSpan={4}>Galimas taupymas</td><td className="num">{formatPrice(saving)}</td></tr></tfoot></table></div>
      <ErrorNote error={error} />
      <div className="form-actions"><button className="button button-primary" type="button" onClick={apply} disabled={busy || chosen.length === 0}>{busy ? 'Taikoma…' : 'Taikyti pasirinktus pakeitimus'}</button><Link className="button button-plain" href={`/uzsakymai/${id}`}>Palikti kaip yra</Link></div>
    </>}
  </section>;
}

export default function OptimisationPage({ params }: { params: { id: string } }) { return <AppShell><Optimise id={params.id} /></AppShell>; }
