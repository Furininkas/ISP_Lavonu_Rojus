'use client';
import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { ErrorNote, SuccessPanel, suPranesimu } from '../components/ui';
import { api, errorText } from '../lib/api';
import { useRouter } from 'next/navigation';

const empty = { vardas: '', pavarde: '', elPastas: '', telefonoNr: '', slapyvardis: '', slaptazodis: '', pakartoti: '', tipas: 'Klientas', imonesPavadinimas: '' };

export default function RegisterPage() {
  const router = useRouter();
  const [f, setF] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.slaptazodis !== f.pakartoti) { setError('Slaptažodžiai nesutampa.'); return; }
    setBusy(true); setError(null);
    try {
      await api('/auth/registracija', { body: {
        vardas: f.vardas, pavarde: f.pavarde, elPastas: f.elPastas, slaptazodis: f.slaptazodis,
        slapyvardis: f.slapyvardis || null, telefonoNr: f.telefonoNr || null, tipas: f.tipas,
        imonesPavadinimas: f.tipas === 'Tiekejas' ? f.imonesPavadinimas : null,
      } });
      router.push(suPranesimu('/prisijungti', 'Registracija sėkminga. Prisijunkite su savo duomenimis.'));
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  return <><SiteHeader /><main className="container app-main"><section className="screen-form">
    <Link className="back-link" href="/prisijungti">← Prisijungimas</Link>
    <p className="section-kicker">Informacija</p><h1>Registracija</h1>
    <p className="screen-intro">Sukurkite paskyrą, kad galėtumėte tvarkyti užsakymus ir svarbią informaciją.</p>
    {done ? <SuccessPanel title="Paskyra sukurta" text="Dabar galite prisijungti su savo el. paštu ir slaptažodžiu." href="/prisijungti" label="Prisijungti" /> :
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>Vardas<input value={f.vardas} onChange={set('vardas')} required /></label>
          <label>Pavardė<input value={f.pavarde} onChange={set('pavarde')} required /></label>
          <label>El. paštas<input type="email" value={f.elPastas} onChange={set('elPastas')} placeholder="vardas@pastas.lt" required /></label>
          <label>Telefono numeris<input value={f.telefonoNr} onChange={set('telefonoNr')} placeholder="+370" /></label>
          <label>Slapyvardis <span className="hint">(nebūtina)</span><input value={f.slapyvardis} onChange={set('slapyvardis')} /></label>
          <label>Paskyros tipas<select value={f.tipas} onChange={set('tipas')}><option value="Klientas">Klientas</option><option value="Tiekejas">Paslaugų / prekių tiekėjas</option></select></label>
          {f.tipas === 'Tiekejas' && <label className="full">Įmonės pavadinimas<input value={f.imonesPavadinimas} onChange={set('imonesPavadinimas')} required /></label>}
          <label>Slaptažodis<input type="password" value={f.slaptazodis} onChange={set('slaptazodis')} minLength={8} placeholder="bent 8 simboliai" autoComplete="new-password" required /></label>
          <label>Pakartokite slaptažodį<input type="password" value={f.pakartoti} onChange={set('pakartoti')} minLength={8} autoComplete="new-password" required /></label>
        </div>
        <ErrorNote error={error} />
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Kuriama…' : 'Sukurti paskyrą →'}</button>
      </form>}
  </section></main><SiteFooter /></>;
}
