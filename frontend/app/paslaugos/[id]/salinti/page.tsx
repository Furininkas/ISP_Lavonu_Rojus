'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, Loading, NotFoundPanel, SuccessPanel } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import type { Paslauga } from '../../../lib/types';

/** Ištrinti paslaugą – services already in orders are hidden instead of deleted (server decides). */
function Delete({ id }: { id: string }) {
  const { data, loading } = useLoad<Paslauga>(`/paslaugos/${id}`);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (loading) return <Loading />;
  if (result) return <SuccessPanel title="Atlikta" text={result} href="/paslaugos" label="Grįžti į paslaugas" />;
  if (!data) return <NotFoundPanel text="Paslauga nerasta" backHref="/paslaugos" backLabel="Visos paslaugos" />;
  const confirm = async () => {
    setBusy(true); setError(null);
    try { const r = await api<{ pranesimas: string }>(`/paslaugos/${id}`, { method: 'DELETE' }); setResult(r.pranesimas); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  };
  return <section className="screen-form"><p className="section-kicker">Paslaugos šalinimas</p><h1>Ar tikrai norite pašalinti paslaugą „{data.pavadinimas}“?</h1><p className="screen-intro">Jei paslauga jau naudojama užsakymuose, ji bus paslėpta iš katalogo, o užsakymų istorija išliks.</p>
    <ErrorNote error={error} />
    <div className="confirm-panel"><button className="button button-danger" type="button" onClick={confirm} disabled={busy}>Taip, pašalinti</button><Link className="button button-plain" href={`/paslaugos/${id}`}>Atšaukti</Link></div></section>;
}

export default function DeleteServicePage({ params }: { params: { id: string } }) { return <AppShell roles={['Darbuotojas', 'Tiekejas']}><Delete id={params.id} /></AppShell>; }
