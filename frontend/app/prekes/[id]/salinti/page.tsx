'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading, NotFoundPanel, SuccessPanel, suPranesimu } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import type { Preke } from '../../../lib/types';
import { useRouter } from 'next/navigation';

function Delete({ id }: { id: string }) {
  const router = useRouter();
  const { data, loading } = useLoad<Preke>(`/prekes/${id}`);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (loading) return <Loading />;
  if (done) return <SuccessPanel title="Prekė pašalinta" text="Prekė pašalinta iš katalogo." href="/prekes" label="Į katalogą" />;
  if (!data) return <NotFoundPanel text="Prekė nerasta" backHref="/prekes" backLabel="Į katalogą" />;
  const confirm = async () => {
    setBusy(true); setError(null);
    try { await api(`/prekes/${id}`, { method: 'DELETE' }); router.push(suPranesimu('/pagrindinis', 'Prekė ištrinta.')); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  };
  return <section className="screen-form"><p className="section-kicker">Prekės šalinimas</p><h1>Ar tikrai norite pašalinti prekę „{data.pavadinimas}“?</h1><p className="screen-intro">Šis veiksmas pašalins prekę iš katalogo.</p>
    <ErrorNote error={error} />
    <div className="confirm-panel"><button className="button button-danger" type="button" onClick={confirm} disabled={busy}>Taip, pašalinti</button><Link className="button button-plain" href={`/prekes/${id}`}>Atšaukti</Link></div></section>;
}

export default function DeleteProductPage({ params }: { params: { id: string } }) { return <AppShell roles={['Darbuotojas']}><Delete id={params.id} /></AppShell>; }
