'use client';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '../../../components/AppShell';
import { GoodsLine, OrderLinesEditor, ServiceLine, toDtoLines } from '../../../components/OrderLinesEditor';
import { ErrorNote, Loading, NotFoundPanel, SuccessPanel, suPranesimu } from '../../../components/ui';
import { api, errorText, useLoad } from '../../../lib/api';
import type { Uzsakymas } from '../../../lib/types';
import { useRouter } from 'next/navigation';

/** Redaguoti užsakymą – only while the order is new; the server re-validates stock and dates. */
function Edit({ id }: { id: string }) {
  const router = useRouter();
  const { data: u, loading } = useLoad<Uzsakymas>(`/uzsakymai/${id}`);
  const [goods, setGoods] = useState<GoodsLine[]>([]);
  const [services, setServices] = useState<ServiceLine[]>([]);
  const [biudzetas, setBiudzetas] = useState('');
  const [pastabos, setPastabos] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!u) return;
    setGoods(u.prekes.map(p => ({ prekeId: p.prekeId, title: p.pavadinimas, price: p.vienetoKaina, kiekis: p.kiekis })));
    setServices(u.paslaugos.map(p => ({ key: `s${p.id}`, paslaugaId: p.paslaugaId, title: p.pavadinimas, price: p.vienetoKaina, kiekis: p.kiekis, vykdymoData: p.vykdymoData, pradziosLaikas: p.pradziosLaikas ?? '', vieta: p.vieta ?? '' })));
    setBiudzetas(u.biudzetas != null ? String(u.biudzetas) : '');
    setPastabos(u.pastabos ?? '');
  }, [u]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api(`/uzsakymai/${id}`, { method: 'PUT', body: { velionisId: u!.velionis.id, biudzetas: biudzetas ? Number(biudzetas) : null, pastabos: pastabos || null, ...toDtoLines(goods, services) } });
      router.push(suPranesimu(`/uzsakymai/${id}`, 'Užsakymas sėkmingai atnaujintas.'));
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <Loading />;
  if (!u) return <NotFoundPanel text="Užsakymas nerastas" backHref="/uzsakymai" backLabel="Visi užsakymai" />;
  if (saved) return <SuccessPanel title="Užsakymas atnaujintas" text="Pakeisti užsakymo duomenys išsaugoti." href={`/uzsakymai/${id}`} label="Grįžti į užsakymą" />;
  if (!u.galimaRedaguoti) return <section className="screen-form"><h1>Užsakymo redaguoti negalima</h1><p className="screen-intro">Redaguoti galima tik naujus, dar nepatvirtintus užsakymus.</p><Link className="button button-purple" href={`/uzsakymai/${id}`}>Grįžti →</Link></section>;
  return <section className="screen-form" style={{ maxWidth: 940 }}><Link className="back-link" href={`/uzsakymai/${id}`}>← Grįžti į užsakymą</Link><p className="section-kicker">Užsakymas #{u.numeris}</p><h1>Užsakymo redagavimo forma</h1><p className="screen-intro">Pakeiskite prekių kiekius, paslaugų datą, laiką ir vietą, pridėkite naujų prekių ar paslaugų. Pakeitimai įsigalios paspaudus „Išsaugoti pakeitimus“.</p>
    <form onSubmit={submit}>
      <OrderLinesEditor goods={goods} setGoods={setGoods} services={services} setServices={setServices} allowAdd biudzetas={biudzetas ? Number(biudzetas) : null} />
      <section className="ole-section">
        <header className="ole-head"><h3>Papildoma informacija</h3></header>
        <div className="order-extra">
          <label>Biudžetas, €<input type="number" min={0} step="0.01" value={biudzetas} onChange={e => setBiudzetas(e.target.value)} placeholder="Nenurodytas" /><span className="hint">Naudojamas kainos optimizavimui.</span></label>
          <label>Pastabos<textarea value={pastabos} onChange={e => setPastabos(e.target.value)} placeholder="Pvz. pageidavimai dėl gėlių, muzikos ar transporto" /></label>
        </div>
      </section>
      <ErrorNote error={error} />
      <div className="form-actions"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saugoma…' : 'Išsaugoti pakeitimus →'}</button><Link className="button button-plain" href={`/uzsakymai/${id}`}>Atšaukti</Link></div>
    </form></section>;
}

export default function EditOrderPage({ params }: { params: { id: string } }) { return <AppShell><Edit id={params.id} /></AppShell>; }
