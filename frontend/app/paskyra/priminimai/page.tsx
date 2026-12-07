'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ErrorNote, Loading } from '../../components/ui';
import { api, errorText, useLoad } from '../../lib/api';
import { daysUntil, monthShort, todayIso } from '../../lib/format';
import type { Priminimas, Velionis } from '../../lib/types';

function statusText(iso: string) {
  const d = daysUntil(iso);
  return d === 0 ? 'Šiandien' : d === 1 ? 'Rytoj' : d < 7 ? `Po ${d} d.` : d < 31 ? `Po ${Math.round(d / 7)} sav.` : `Po ${Math.round(d / 30)} mėn.`;
}

/** Priminimai – generated automatically every day (Laikmatis) and e-mailed; clients can also add their own. */
function Reminders() {
  const { user } = useAuth();
  const darbuotojas = user?.tipas === 'Darbuotojas';
  const { data, error, loading, reload } = useLoad<Priminimas[]>('/priminimai');
  const { data: velioniai } = useLoad<Velionis[]>('/velioniai');
  const [f, setF] = useState({ velionisId: '', atminimoPavadinimas: '', atminimoData: todayIso(7), tekstas: '' });
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      await api('/priminimai', { body: { velionisId: Number(f.velionisId || velioniai?.[0]?.id), atminimoPavadinimas: f.atminimoPavadinimas, atminimoData: f.atminimoData, tekstas: f.tekstas || null } });
      setShowForm(false); setF({ ...f, atminimoPavadinimas: '', tekstas: '' }); reload();
    } catch (err) { setFormError(errorText(err)); }
  };
  const remove = async (id: number) => { try { await api(`/priminimai/${id}`, { method: 'DELETE' }); reload(); } catch (err) { setNotice(errorText(err)); } };
  const runNow = async () => {
    try { const r = await api<{ sugeneruota: number; issiusta: number; klaidos: number }>('/priminimai/vykdyti', { method: 'POST' }); setNotice(`Sugeneruota: ${r.sugeneruota}, išsiųsta: ${r.issiusta}, klaidų: ${r.klaidos}.`); reload(); }
    catch (err) { setNotice(errorText(err)); }
  };

  return <><Link className="back-link" href={darbuotojas ? '/administravimas' : '/paskyra'}>← Grįžti</Link>
    <div className="reminders-heading"><div><p className="section-kicker">{darbuotojas ? 'Visi priminimai' : 'Mano paskyra'}</p><h1>Priminimai</h1><p>Artėjančios atminimo datos. Priminimai sugeneruojami kasdien ir išsiunčiami el. paštu likus savaitei.</p></div><span className="reminder-count">{data?.length ?? 0} aktyvūs</span></div>
    {notice && <p className="notice">{notice}</p>}
    <ErrorNote error={error} />
    {loading ? <Loading /> : data?.length === 0 ? <p className="notice">Artėjančių priminimų nėra.</p> :
      <section className="reminder-list" aria-label="Artėjantys priminimai">{data?.map(r => <article key={r.id}><div className="reminder-date"><strong>{r.atminimoData.slice(8, 10)}</strong><span>{monthShort(r.atminimoData)}</span></div><div><p className="reminder-status">{statusText(r.atminimoData)} · {r.issiustas ? 'išsiųsta el. paštu' : 'dar neišsiųsta'}</p><h2>{r.atminimoPavadinimas}</h2><p>{r.tekstas}</p>{darbuotojas && <p className="hint">{r.velionis}</p>}<button className="link-button hint" type="button" onClick={() => remove(r.id)}>Pašalinti</button></div><span className="reminder-dot" aria-hidden="true" /></article>)}</section>}
    <section className="reminder-note"><div><p className="section-kicker">Pranešimai</p><h2>{darbuotojas ? 'Paleisti priminimų tikrinimą dabar' : 'Norite pridėti savo priminimą?'}</h2><p>{darbuotojas ? 'Laikmatis tai daro automatiškai kartą per parą.' : 'Pvz. vardadienis ar kita jums svarbi data.'}</p></div>
      {darbuotojas ? <button className="button button-purple" type="button" onClick={runNow}>Generuoti ir išsiųsti →</button> : <button className="button button-purple" type="button" onClick={() => setShowForm(s => !s)}>{showForm ? 'Uždaryti' : 'Pridėti priminimą →'}</button>}</section>
    {showForm && !darbuotojas && <section className="screen-form"><form onSubmit={add}><div className="form-grid">
      <label>Velionis<select value={f.velionisId} onChange={e => setF({ ...f, velionisId: e.target.value })}>{velioniai?.map(v => <option key={v.id} value={v.id}>{v.vardas} {v.pavarde}</option>)}</select></label>
      <label>Data<input type="date" min={todayIso()} value={f.atminimoData} onChange={e => setF({ ...f, atminimoData: e.target.value })} required /></label>
      <label className="full">Pavadinimas<input value={f.atminimoPavadinimas} onChange={e => setF({ ...f, atminimoPavadinimas: e.target.value })} required /></label>
      <label className="full">Tekstas<textarea value={f.tekstas} onChange={e => setF({ ...f, tekstas: e.target.value })} /></label>
    </div>{velioniai?.length === 0 && <p className="hint">Velionį galite įvesti kurdami užsakymą.</p>}<ErrorNote error={formError} /><button className="button button-primary" type="submit" disabled={!velioniai?.length}>Išsaugoti priminimą</button></form></section>}
  </>;
}

export default function RemindersPage() { return <AppShell roles={['Klientas', 'Darbuotojas']}><Reminders /></AppShell>; }
