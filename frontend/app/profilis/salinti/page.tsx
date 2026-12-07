'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../components/AuthState';
import { ErrorNote, suPranesimu } from '../../components/ui';
import { api, errorText } from '../../lib/api';

function DeleteProfile() {
  const { setUser } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true); setError(null);
    try { await api('/profilis', { method: 'DELETE' }); router.push(suPranesimu('/prisijungti', 'Jūsų profilis ištrintas.')); setUser(null); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  };
  return <section className="screen-form"><Link className="back-link" href="/profilis">← Grįžti į profilį</Link><p className="section-kicker">Patvirtinimas</p><h1>Ištrinti profilį?</h1><p className="screen-intro">Šis veiksmas negrįžtamai pašalins paskyrą, jūsų artimųjų įrašus, užsakymų istoriją ir priminimus. Ar tikrai norite tęsti?</p>
    <ErrorNote error={error} />
    <div className="confirm-panel"><button className="button button-danger" type="button" onClick={confirm} disabled={busy}>{busy ? 'Trinama…' : 'Patvirtinti ištrynimą'}</button><Link className="button button-plain" href="/profilis">Atšaukti</Link></div></section>;
}

export default function DeleteProfilePage() { return <AppShell><DeleteProfile /></AppShell>; }
