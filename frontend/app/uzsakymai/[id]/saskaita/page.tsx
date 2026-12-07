'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { useAuth } from '../../../components/AuthState';
import { ErrorNote, Loading } from '../../../components/ui';
import { api, ApiError, errorText } from '../../../lib/api';
import { formatPrice } from '../../../lib/format';
import type { Saskaita } from '../../../lib/types';

/**
 * Generuoti sąskaitą faktūrą: buyer data form → server validates and returns the invoice JSON →
 * the server generates the invoice PDF from that JSON (template) and keeps it; the page shows a preview and the download.
 */
function Invoice({ id }: { id: string }) {
  const { user } = useAuth();
  const [sf, setSf] = useState<Saskaita | null>(null);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({ vardas: '', elPastas: '', adresas: '', imonesKodas: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Saskaita>(`/uzsakymai/${id}/saskaita`).then(setSf).catch(e => { if (!(e instanceof ApiError && e.status === 404)) setError(errorText(e)); }).finally(() => setLoading(false));
  }, [id]);
  useEffect(() => { if (user) setF(x => ({ ...x, vardas: x.vardas || `${user.vardas} ${user.pavarde}`, elPastas: x.elPastas || user.elPastas, adresas: x.adresas || (user.adresas ?? '') })); }, [user]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { setSf(await api<Saskaita>(`/uzsakymai/${id}/saskaita`, { body: { ...f, imonesKodas: f.imonesKodas || null } })); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <Loading />;
  if (!sf) return <section className="screen-form"><Link className="back-link" href={`/uzsakymai/${id}`}>← Grįžti į užsakymą</Link><p className="section-kicker">Informacija</p><h1>Pirkėjo duomenų įvedimo forma</h1><p className="screen-intro">Įveskite duomenis, reikalingus sąskaitai parengti.</p>
    <form onSubmit={submit}><div className="form-grid">
      <label className="full">Vardas ir pavardė / įmonės pavadinimas<input value={f.vardas} onChange={e => setF({ ...f, vardas: e.target.value })} required /></label>
      <label>El. paštas<input type="email" value={f.elPastas} onChange={e => setF({ ...f, elPastas: e.target.value })} required /></label>
      <label>Įmonės kodas <span className="hint">(jei taikoma, 7 arba 9 skaitmenys)</span><input value={f.imonesKodas} onChange={e => setF({ ...f, imonesKodas: e.target.value })} inputMode="numeric" /></label>
      <label className="full">Adresas<input value={f.adresas} onChange={e => setF({ ...f, adresas: e.target.value })} required /></label>
    </div><ErrorNote error={error} /><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Ruošiama…' : 'Parengti sąskaitą →'}</button></form></section>;

  return <section>
    <div className="form-actions no-print" style={{ marginBottom: 20 }}><Link className="back-link" href={`/uzsakymai/${id}`}>← Grįžti į užsakymą</Link><a className="button button-primary" href={`/api/uzsakymai/${id}/saskaita/pdf`} download>Atsisiųsti PDF</a><button className="button button-plain" type="button" onClick={() => setSf(null)}>Keisti pirkėjo duomenis</button></div>
    <p className="notice notice-ok no-print">Sąskaita faktūra {sf.sfNumeris} sugeneruota. PDF failą galite atsisiųsti paspaudę „Atsisiųsti PDF“.</p>
    <article className="invoice">
      <h2>PVM sąskaita faktūra</h2><p>Serija ir Nr. <b>{sf.sfNumeris}</b> · Data {sf.data} · Apmokėti iki {sf.apmokejimoTerminas}</p>
      <div className="invoice-parties">
        <div><p className="section-kicker">Pardavėjas</p><p><b>{sf.pardavejas.pavadinimas}</b></p><p>Įmonės kodas {sf.pardavejas.imonesKodas}</p><p>PVM kodas {sf.pardavejas.pvmKodas}</p><p>{sf.pardavejas.adresas}</p><p>{sf.pardavejas.elPastas}</p></div>
        <div><p className="section-kicker">Pirkėjas</p><p><b>{sf.pirkejas.vardas}</b></p>{sf.pirkejas.imonesKodas && <p>Įmonės kodas {sf.pirkejas.imonesKodas}</p>}<p>{sf.pirkejas.adresas}</p><p>{sf.pirkejas.elPastas}</p></div>
      </div>
      <table className="data-table"><thead><tr><th>Pavadinimas</th><th className="num">Kiekis</th><th className="num">Kaina</th><th className="num">Nuolaida</th><th className="num">Suma</th></tr></thead><tbody>
        {sf.eilutes.map((e, i) => <tr key={i}><td>{e.pavadinimas}</td><td className="num">{e.kiekis}</td><td className="num">{formatPrice(e.vienetoKaina)}</td><td className="num">{e.nuolaida ? `${e.nuolaida}%` : '—'}</td><td className="num">{formatPrice(e.suma)}</td></tr>)}
      </tbody><tfoot>
        <tr><td colSpan={4}>Suma be PVM</td><td className="num">{formatPrice(sf.sumaBePvm)}</td></tr>
        <tr><td colSpan={4}>PVM {sf.pvmTarifas} %</td><td className="num">{formatPrice(sf.pvm)}</td></tr>
        <tr className="table-foot"><td colSpan={4}>Iš viso mokėti</td><td className="num">{formatPrice(sf.viso)}</td></tr>
      </tfoot></table>
      <p className="hint" style={{ marginTop: 18 }}>Užsakymas #{sf.uzsakymoNumeris}. Sąskaita sugeneruota informacinėje sistemoje „Lavonų rojus“.</p>
    </article>
  </section>;
}

export default function InvoicePage({ params }: { params: { id: string } }) { return <AppShell><Invoice id={params.id} /></AppShell>; }
