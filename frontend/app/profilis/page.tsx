'use client';
import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { ErrorNote, Loading } from '../components/ui';
import { useLoad } from '../lib/api';
import { roleLabel } from '../lib/format';
import type { Naudotojas } from '../lib/types';

function Profile() {
  const { logout } = useAuth();
  const { data: n, error, loading } = useLoad<Naudotojas>('/profilis');
  if (loading) return <Loading />;
  if (!n) return <ErrorNote error={error} />;
  const rows: [string, string][] = [
    ['Vardas ir pavardė', `${n.vardas} ${n.pavarde}`], ['Slapyvardis', n.slapyvardis], ['El. paštas', n.elPastas],
    ['Telefono numeris', n.telefonoNr || '—'], ['Adresas', n.adresas || '—'], ['Gimimo data', n.gimimoData || '—'],
    ['Paskyros tipas', roleLabel[n.tipas]], ['Paskyra sukurta', n.sukurimoData],
  ];
  return <><section className="app-heading"><div><p className="section-kicker">Profilis</p><h1>Jūsų informacija</h1></div><Link className="button button-purple" href="/profilis/redaguoti">Redaguoti profilį →</Link></section>
    <section className="two-column"><article className="detail-panel">{rows.map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</article>
      <aside className="detail-actions"><h2>Paskyros veiksmai</h2><p>Atnaujinkite savo duomenis arba užbaikite naudojimąsi paskyra.</p><div className="action-links"><Link href="/profilis/redaguoti">Redaguoti duomenis →</Link><Link href="/profilis/salinti">Ištrinti profilį →</Link><button className="link-button" type="button" onClick={logout}>Atsijungti →</button></div></aside></section></>;
}

export default function ProfilePage() { return <AppShell><Profile /></AppShell>; }
