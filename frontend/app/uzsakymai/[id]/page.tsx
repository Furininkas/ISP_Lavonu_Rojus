'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ErrorNote, Loading, NotFoundPanel, StatusBadge } from '../../components/ui';
import { api, errorText, useLoad } from '../../lib/api';
import { formatDuration, formatPrice } from '../../lib/format';
import type { Busena, Uzsakymas } from '../../lib/types';

/** Peržiūrėti užsakymą – order window with all actions. */
function Order({ id }: { id: string }) {
  const { user } = useAuth();
  const { data: u, setData, loading } = useLoad<Uzsakymas>(`/uzsakymai/${id}`);
  const [error, setError] = useState<string | null>(null);
  if (loading) return <Loading />;
  if (!u) return <NotFoundPanel text="Užsakymas nerastas" backHref="/uzsakymai" backLabel="Visi užsakymai" />;
  const owner = user?.id === u.klientas.id;
  const darbuotojas = user?.tipas === 'Darbuotojas';
  const canAct = owner || darbuotojas;

  const changeStatus = async (busena: Busena) => {
    setError(null);
    try { setData(await api<Uzsakymas>(`/uzsakymai/${u.id}/busena`, { body: { busena } })); }
    catch (err) { setError(errorText(err)); }
  };

  return <><Link className="back-link" href="/uzsakymai">← Visi užsakymai</Link>
    <section className="app-heading"><div><p className="section-kicker">Užsakymas #{u.numeris} · {u.data}</p><h1>Užsakymo langas <StatusBadge busena={u.busena} /></h1></div><p>Velionis: <b>{u.velionis.vardas} {u.velionis.pavarde}</b>{!owner && <> · Klientas: {u.klientas.vardas} {u.klientas.pavarde} ({u.klientas.elPastas})</>}</p></section>
    <div className="two-column"><section className="order-summary">
      <h2>Pasirinktos prekės ir paslaugos</h2>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Pavadinimas</th><th>Detalės</th><th className="num">Kiekis</th><th className="num">Suma</th></tr></thead><tbody>
        {u.prekes.map(p => <tr key={`g${p.id}`}><td>{p.pavadinimas}</td><td className="hint">{p.kategorija}{p.nuolaida ? ` · nuolaida ${p.nuolaida}%` : ''}</td><td className="num">{p.kiekis}</td><td className="num">{formatPrice(p.suma)}</td></tr>)}
        {u.paslaugos.map(p => <tr key={`s${p.id}`}><td>{p.pavadinimas}</td><td className="hint">{p.vykdymoData} {p.pradziosLaikas ?? ''}{p.vieta ? ` · ${p.vieta}` : ''}{p.tiekejas ? ` · ${p.tiekejas}` : ''}</td><td className="num">{p.kiekis}</td><td className="num">{formatPrice(p.suma)}</td></tr>)}
      </tbody><tfoot>
        <tr><td colSpan={3}>Suma be PVM</td><td className="num">{formatPrice(u.sumaBePvm)}</td></tr>
        <tr><td colSpan={3}>PVM (21 %)</td><td className="num">{formatPrice(u.pvm)}</td></tr>
        <tr className="table-foot"><td colSpan={3}>Iš viso</td><td className="num">{formatPrice(u.suma)}</td></tr>
      </tfoot></table></div>
      {u.biudzetas != null && <p>Biudžetas: {formatPrice(u.biudzetas)} {u.suma > u.biudzetas ? <span className="stock-out">(viršytas {formatPrice(u.suma - u.biudzetas)})</span> : '(neviršytas)'}</p>}
      {u.pastabos && <p>Pastabos: {u.pastabos}</p>}
      {u.marsrutai.length > 0 && <><h2>Transportavimo maršrutas</h2>{u.marsrutai.map(m => <p key={m.id}>{m.pradziosAdresas} → {m.pabaigosAdresas}: {m.atstumas} km, {formatDuration(m.numatomaTrukme)}</p>)}</>}
      {u.saskaita && <p>Sąskaita faktūra: <Link href={`/uzsakymai/${u.id}/saskaita`}>{u.saskaita.sfNumeris}</Link> ({u.saskaita.data})</p>}
    </section>
      {canAct && <aside className="detail-actions"><h2>Užsakymo veiksmai</h2><p>Pasirinkite, ką norite atlikti su šiuo užsakymu.</p><div className="action-links">
        {u.galimaRedaguoti && <Link href={`/uzsakymai/${u.id}/redaguoti`}>Redaguoti užsakymą</Link>}
        {u.galimaRedaguoti && <Link href={`/uzsakymai/${u.id}/optimizavimas`}>Optimizuoti užsakymo kainą</Link>}
        {u.busena !== 'Atsauktas' && <Link href={`/uzsakymai/${u.id}/saskaita`}>{u.saskaita ? 'Peržiūrėti sąskaitą faktūrą' : 'Generuoti sąskaitą faktūrą'}</Link>}
        {owner && u.paslaugos.some(p => p.vieta) && u.busena !== 'Atsauktas' && <Link href={`/marsrutas?uzsakymas=${u.id}`}>Sudaryti transportavimo maršrutą</Link>}
        {u.galimaAtsaukti && <Link href={`/uzsakymai/${u.id}/atsaukti`}>Atšaukti užsakymą</Link>}
      </div>
        {darbuotojas && u.galimaAtsaukti && <div className="form-actions" style={{ marginTop: 18 }}>
          {u.busena === 'Naujas' && <button className="button button-primary" type="button" onClick={() => changeStatus('Patvirtintas')}>Patvirtinti</button>}
          <button className="button button-plain" type="button" onClick={() => changeStatus('Apmoketas')}>Pažymėti apmokėtu</button>
        </div>}
        <ErrorNote error={error} />
      </aside>}
    </div></>;
}

export default function OrderPage({ params }: { params: { id: string } }) { return <AppShell><Order id={params.id} /></AppShell>; }
