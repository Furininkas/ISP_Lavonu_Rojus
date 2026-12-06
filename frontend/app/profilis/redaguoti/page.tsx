'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ErrorNote, Loading, SuccessPanel } from '../../components/ui';
import { api, errorText, useLoad } from '../../lib/api';
import type { Naudotojas } from '../../lib/types';

function EditProfile() {
  const { setUser, user } = useAuth();
  const { data, error: loadError, loading } = useLoad<Naudotojas>('/profilis');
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
      const n = await api<Naudotojas>('/profilis', { method: 'PUT', body: { ...f, telefonoNr: f.telefonoNr || null, adresas: f.adresas || null, gimimoData: f.gimimoData || null, naujasSlaptazodis: f.naujasSlaptazodis || null } });
      setUser({ ...n, tiekejasId: user?.tiekejasId ?? null });
      setSaved(true);
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <Loading />;
  if (!data) return <ErrorNote error={loadError} />;
  return <section className="screen-form"><Link className="back-link" href="/profilis">← Profilis</Link><p className="section-kicker">Informacija</p><h1>Profilio redagavimas</h1><p className="screen-intro">Atnaujinkite savo kontaktinius duomenis.</p>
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
      </div><ErrorNote error={error} /><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saugoma…' : 'Išsaugoti pakeitimus →'}</button></form>}
  </section>;
}

export default function EditProfilePage() { return <AppShell><EditProfile /></AppShell>; }
