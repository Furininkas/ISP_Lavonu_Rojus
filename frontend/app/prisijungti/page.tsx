'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { useAuth } from '../components/AuthState';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { ErrorNote, Pranesimas } from '../components/ui';
import { errorText } from '../lib/api';

export default function SignInPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [prisijungimas, setPrisijungimas] = useState('');
  const [slaptazodis, setSlaptazodis] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await login(prisijungimas, slaptazodis);
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(next && next.startsWith('/') && !next.startsWith('//') ? next : '/pagrindinis');
    } catch (err) { setError(errorText(err)); setBusy(false); }
  };

  return <><SiteHeader /><main className="sign-in-page"><section className="container login-wrap"><div><p className="section-kicker">Paskyra</p><h1>Prisijunkite prie<br /><em>savo paskyros.</em></h1><p>Čia rasite paslaugas, užsakymus ir svarbiausią informaciją vienoje vietoje.</p></div>
    <form className="login-form" onSubmit={submit}>
      <Pranesimas />
      <label>El. paštas arba slapyvardis<input value={prisijungimas} onChange={e => setPrisijungimas(e.target.value)} placeholder="vardas@pastas.lt" autoComplete="username" required /></label>
      <label>Slaptažodis<input type="password" value={slaptazodis} onChange={e => setSlaptazodis(e.target.value)} placeholder="••••••••" autoComplete="current-password" required /></label>
      <ErrorNote error={error} />
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Jungiamasi…' : 'Prisijungti →'}</button>
      <p>Naujas naudotojas? <Link href="/registracija">Registruotis</Link></p>
    </form></section></main><SiteFooter /></>;
}
