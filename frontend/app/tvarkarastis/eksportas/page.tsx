'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ErrorNote } from '../../components/ui';
import { errorText, useLoad } from '../../lib/api';
import { todayIso } from '../../lib/format';

type Failas = { id: number; pavadinimas: string; formatas: string; sukurimoData: string; dydis: number; paslaugu: number; sukure: string };

/**
 * Eksportuoti tvarkaraštį (sequence diagram): the employee picks a period and a file format; the server checks the
 * period, selects the services planned in it, generates a PDF or Excel file, saves it and returns it for download.
 */
function Export() {
  const [nuo, setNuo] = useState(todayIso());
  const [iki, setIki] = useState(todayIso(30));
  const [formatas, setFormatas] = useState<'pdf' | 'xlsx'>('pdf');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { data: failai, reload } = useLoad<Failas[]>('/tvarkarastis/failai');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('nuo')) setNuo(q.get('nuo')!);
    if (q.get('iki')) setIki(q.get('iki')!);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setDone(null);
    try {
      const res = await fetch(`/api/tvarkarastis/eksportas?nuo=${nuo}&iki=${iki}&formatas=${formatas}`, { credentials: 'same-origin' });
      if (!res.ok) { const d = await res.json().catch(() => null); throw new Error(d?.klaida ?? `Klaida (${res.status})`); }
      const name = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `tvarkarastis.${formatas}`;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
      setDone(`${formatas === 'pdf' ? 'PDF' : 'Excel'} failas „${name}“ sugeneruotas ir atsisiųstas.`);
      reload();
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  return <section className="screen-form"><Link className="back-link" href="/tvarkarastis">← Grįžti į tvarkaraštį</Link><p className="section-kicker">Tvarkaraštis</p><h1>Tvarkaraščio eksportavimas</h1><p className="screen-intro">Pasirinkite laikotarpį ir failo formatą. Į failą įtraukiamos visos tame laikotarpyje suplanuotos paslaugos.</p>
    <form onSubmit={submit}><div className="form-grid">
      <label>Nuo<input type="date" value={nuo} onChange={e => setNuo(e.target.value)} required /></label>
      <label>Iki<input type="date" value={iki} onChange={e => setIki(e.target.value)} required /></label>
      <label className="full">Formatas<select value={formatas} onChange={e => setFormatas(e.target.value as 'pdf' | 'xlsx')}><option value="pdf">PDF (.pdf)</option><option value="xlsx">Excel (.xlsx)</option></select></label>
    </div><ErrorNote error={error} />{done && <p className="notice notice-ok">{done}</p>}<button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Generuojama…' : 'Eksportuoti'}</button></form>
    {failai && failai.length > 0 && <div style={{ marginTop: 32 }}><h2 style={{ fontSize: 22, letterSpacing: '-.5px', margin: '0 0 12px' }}>Anksčiau eksportuoti failai</h2>
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Failas</th><th>Formatas</th><th>Sukurta</th><th className="num">Paslaugų</th><th className="num">Dydis</th><th /></tr></thead>
        <tbody>{failai.map(f => <tr key={f.id}><td>{f.pavadinimas}<br /><span className="hint">{f.sukure}</span></td><td>{f.formatas}</td><td>{f.sukurimoData}</td><td className="num">{f.paslaugu}</td><td className="num">{f.dydis} kB</td><td><a href={`/api/tvarkarastis/failai/${f.id}`} download>Atsisiųsti</a></td></tr>)}</tbody></table></div></div>}
  </section>;
}

export default function ExportSchedulePage() { return <AppShell roles={['Darbuotojas']}><Export /></AppShell>; }
