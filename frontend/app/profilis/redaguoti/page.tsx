'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ErrorNote, Loading, SuccessPanel } from '../../components/ui';
import { api, errorText, useLoad } from '../../lib/api';
import type { Naudotojas } from '../../lib/types';

type VelionisForm = { key: string; id: number | null; vardas: string; pavarde: string; gimimoData: string; mirtiesData: string; laidojimoData: string };
type VelionisApi = { id: number; vardas: string; pavarde: string; gimimoData: string | null; mirtiesData: string | null; laidojimoData: string | null };

function EditProfile() {
  const { setUser, user } = useAuth();
  const { data, error: loadError, loading } = useLoad<Naudotojas>('/profilis');
  const klientas = user?.tipas === 'Klientas';
  const { data: velioniaiApi } = useLoad<VelionisApi[]>(klientas ? '/velioniai' : null);
  const [velioniai, setVelioniai] = useState<VelionisForm[]>([]);
  useEffect(() => {
    if (velioniaiApi) setVelioniai(velioniaiApi.map(v => ({ key: `v${v.id}`, id: v.id, vardas: v.vardas, pavarde: v.pavarde, gimimoData: v.gimimoData ?? '', mirtiesData: v.mirtiesData ?? '', laidojimoData: v.laidojimoData ?? '' })));
  }, [velioniaiApi]);
  const updV = (i: number, k: keyof VelionisForm) => (e: React.ChangeEvent<HTMLInputElement>) => setVelioniai(velioniai.map((v, j) => j === i ? { ...v, [k]: e.target.value } : v));
  const addV = () => setVelioniai([...velioniai, { key: `n${Date.now()}`, id: null, vardas: '', pavarde: '', gimimoData: '', mirtiesData: '', laidojimoData: '' }]);
  const [f, setF] = useState({ vardas: '', pavarde: '', elPastas: '', slapyvardis: '', telefonoNr: '', adresas: '', gimimoData: '', naujasSlaptazodis: '' });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setF({ vardas: data.vardas, pavarde: data.pavarde, elPastas: data.elPastas, slapyvardis: data.slapyvardis, telefonoNr: data.telefonoNr ?? '', adresas: data.adresas ?? '', gimimoData: data.gimimoData ?? '', naujasSlaptazodis: '' });
  }, [data]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const n = await api<Naudotojas>('/profilis', { method: 'PUT', body: { ...f, telefonoNr: f.telefonoNr || null, adresas: f.adresas || null, gimimoData: f.gimimoData || null, naujasSlaptazodis: f.naujasSlaptazodis || null,
        velioniai: klientas ? velioniai.map(v => ({ id: v.id, vardas: v.vardas, pavarde: v.pavarde, gimimoData: v.gimimoData || null, mirtiesData: v.mirtiesData || null, laidojimoData: v.laidojimoData || null })) : null } });
      setUser({ ...n, tiekejasId: user?.tiekejasId ?? null });
      setSaved(true);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <Loading />;
  if (!data) return <ErrorNote error={loadError} />;
  return <section className="screen-form"><Link className="back-link" href="/profilis">← Profilis</Link><p className="section-kicker">Informacija</p><h1>Profilio redagavimas</h1><p className="screen-intro">{klientas ? 'Atnaujinkite savo kontaktinius ir velionių duomenis.' : 'Atnaujinkite savo kontaktinius duomenis.'}</p>
    {saved ? <SuccessPanel title="Profilis atnaujintas" text="Pakeitimai sėkmingai išsaugoti." href="/profilis" label="Grįžti į profilį" /> :
      <form onSubmit={submit}><div className="form-grid">
        <label>Vardas<input value={f.vardas} onChange={set('vardas')} required /></label>
        <label>Pavardė<input value={f.pavarde} onChange={set('pavarde')} required /></label>
        <label>El. paštas<input type="email" value={f.elPastas} onChange={set('elPastas')} required /></label>
        <label>Slapyvardis<input value={f.slapyvardis} onChange={set('slapyvardis')} required /></label>
        <label>Telefono numeris<input value={f.telefonoNr} onChange={set('telefonoNr')} /></label>
        <label>Gimimo data<input type="date" value={f.gimimoData} onChange={set('gimimoData')} /></label>
        <label className="full">Adresas<input value={f.adresas} onChange={set('adresas')} /></label>
        <label className="full">Naujas slaptažodis <span className="hint">(palikite tuščią, jei nekeičiate)</span><input type="password" value={f.naujasSlaptazodis} onChange={set('naujasSlaptazodis')} minLength={8} autoComplete="new-password" /></label>
      </div>
      {klientas && <section className="ole-section">
        <header className="ole-head"><h3>Velionių duomenys</h3><span>{velioniai.length} įr.</span></header>
        <p className="hint">Šie duomenys naudojami užsakymuose ir atminimo datų priminimams.</p>
        {velioniai.map((v, i) => <div className="ole-card" key={v.key}>
          <div className="form-grid">
            <label>Vardas<input value={v.vardas} onChange={updV(i, 'vardas')} required /></label>
            <label>Pavardė<input value={v.pavarde} onChange={updV(i, 'pavarde')} required /></label>
          </div>
          <div className="ole-fields" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <label>Gimimo data<input type="date" value={v.gimimoData} onChange={updV(i, 'gimimoData')} /></label>
            <label>Mirties data<input type="date" value={v.mirtiesData} onChange={updV(i, 'mirtiesData')} /></label>
            <label>Laidojimo data<input type="date" value={v.laidojimoData} onChange={updV(i, 'laidojimoData')} /></label>
          </div>
          {v.id == null && <button className="link-button hint" type="button" onClick={() => setVelioniai(velioniai.filter((_, j) => j !== i))}>Atsisakyti</button>}
        </div>)}
        <button className="button button-plain" type="button" onClick={addV} style={{ border: '1px solid var(--line)' }}>+ Pridėti velionį</button>
      </section>}
      <ErrorNote error={error} /><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saugoma…' : 'Išsaugoti pakeitimus →'}</button></form>}
  </section>;
}

export default function EditProfilePage() { return <AppShell><EditProfile /></AppShell>; }
