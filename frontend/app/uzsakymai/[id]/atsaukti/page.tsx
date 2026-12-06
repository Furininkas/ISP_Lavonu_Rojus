'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { ErrorNote, SuccessPanel } from '../../../components/ui';
import { api, errorText } from '../../../lib/api';

/** Atšaukti užsakymą. */
function Cancel({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (done) return <SuccessPanel title="Užsakymas atšauktas" text="Užsakymas nebus toliau vykdomas, rezervuotos prekės grąžintos į sandėlį." href={`/uzsakymai/${id}`} label="Grįžti į užsakymą" />;
  const confirm = async () => {
    setBusy(true); setError(null);
    try { await api(`/uzsakymai/${id}/atsaukti`, { method: 'POST' }); setDone(true); }
    catch (err) { setError(errorText(err)); setBusy(false); }
  };
  return <section className="screen-form"><p className="section-kicker">Užsakymo atšaukimas</p><h1>Ar tikrai norite atšaukti užsakymą?</h1><p className="screen-intro">Užsakymas nebus toliau vykdomas.</p>
    <ErrorNote error={error} />
    <div className="confirm-panel"><button className="button button-danger" type="button" onClick={confirm} disabled={busy}>Taip, atšaukti</button><Link className="button button-plain" href={`/uzsakymai/${id}`}>Atšaukti veiksmą</Link></div></section>;
}

export default function CancelPage({ params }: { params: { id: string } }) { return <AppShell><Cancel id={params.id} /></AppShell>; }
