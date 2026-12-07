'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useCart } from '../components/CartState';
import { GoodsLine, linesTotal, OrderLinesEditor, ServiceLine, toDtoLines } from '../components/OrderLinesEditor';
import { ErrorNote } from '../components/ui';
import { api, errorText, useLoad } from '../lib/api';
import { formatPrice, todayIso } from '../lib/format';
import type { Velionis } from '../lib/types';

/**
 * Sukurti užsakymą: the cart is turned into order lines (loop "kol nori pridėti prekę arba paslaugą"),
 * the client fills in the deceased person and service dates, reviews the summary and confirms.
 */
function Checkout() {
  const { items, clearItems } = useCart();
  const router = useRouter();
  const { data: velioniai } = useLoad<Velionis[]>('/velioniai');
  const [goods, setGoods] = useState<GoodsLine[]>([]);
  const [services, setServices] = useState<ServiceLine[]>([]);
  const [velionisId, setVelionisId] = useState('naujas');
  const [nv, setNv] = useState({ vardas: '', pavarde: '', gimimoData: '', mirtiesData: '', laidojimoData: '' });
  const [biudzetas, setBiudzetas] = useState('');
  const [pastabos, setPastabos] = useState('');
  const [step, setStep] = useState<'form' | 'summary'>('form');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // take the cart over once it has loaded from storage; later cart changes (clearing after submit) must not wipe the form
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || items.length === 0) return;
    initialized.current = true;
    setGoods(items.filter(i => i.kind === 'preke').map(i => ({ prekeId: i.id, title: i.title, price: i.price, kiekis: i.kiekis })));
    setServices(items.filter(i => i.kind === 'paslauga').map(i => ({ key: i.key, paslaugaId: i.id, title: i.title, price: i.price, kiekis: i.kiekis, vykdymoData: todayIso(3), pradziosLaikas: '10:00', vieta: i.vieta ?? '' })));
  }, [items]);
  useEffect(() => { if (velioniai?.length) setVelionisId(String(velioniai[0].id)); }, [velioniai]);

  const total = linesTotal(goods, services);
  const velionisName = velionisId === 'naujas' ? `${nv.vardas} ${nv.pavarde}` : (() => { const v = velioniai?.find(x => String(x.id) === velionisId); return v ? `${v.vardas} ${v.pavarde}` : ''; })();

  const toSummary = (e: FormEvent) => {
    e.preventDefault();
    if (goods.length + services.length === 0) { setError('Užsakyme turi būti bent viena prekė arba paslauga.'); return; }
    setError(null); setStep('summary');
  };

  const confirm = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api<{ id: number }>('/uzsakymai', { body: {
        velionisId: velionisId === 'naujas' ? null : Number(velionisId),
        naujasVelionis: velionisId === 'naujas' ? { vardas: nv.vardas, pavarde: nv.pavarde, gimimoData: nv.gimimoData || null, mirtiesData: nv.mirtiesData || null, laidojimoData: nv.laidojimoData || null } : null,
        biudzetas: biudzetas ? Number(biudzetas) : null, pastabos: pastabos || null, ...toDtoLines(goods, services),
      } });
      clearItems();
      router.push(`/uzsakymas/patvirtinimas?id=${res.id}`);
    } catch (err) { setError(errorText(err)); setStep('form'); setBusy(false); }
  };

  if (items.length === 0 && goods.length + services.length === 0)
    return <section className="screen-form"><p className="section-kicker">Užsakymas</p><h1>Krepšelis tuščias</h1><p className="screen-intro">Pirmiausia pasirinkite prekes ar paslaugas.</p><div className="form-actions"><Link className="button button-primary" href="/paslaugos">Paslaugos</Link><Link className="button button-plain" href="/prekes">Prekės</Link></div></section>;

  if (step === 'summary') return <section className="screen-form"><p className="section-kicker">Užsakymo santrauka</p><h1>Patikrinkite užsakymą</h1>
    <div className="order-summary">
      <p><b>Velionis:</b> {velionisName}</p>
      {goods.map(g => <p key={g.prekeId}>{g.title} × {g.kiekis} — {formatPrice(g.price * g.kiekis)}</p>)}
      {services.map(s => <p key={s.key}>{s.title} × {s.kiekis} · {s.vykdymoData} {s.pradziosLaikas}{s.vieta ? ` · ${s.vieta}` : ''} — {formatPrice(s.price * s.kiekis)}</p>)}
      {biudzetas && <p>Biudžetas: {formatPrice(Number(biudzetas))}</p>}
      {pastabos && <p>Pastabos: {pastabos}</p>}
      <p className="order-total">Iš viso: {formatPrice(total)}</p>
    </div>
    <ErrorNote error={error} />
    <div className="form-actions"><button className="button button-primary" type="button" onClick={confirm} disabled={busy}>{busy ? 'Pateikiama…' : 'Patvirtinti užsakymą →'}</button><button className="button button-plain" type="button" onClick={() => setStep('form')}>Grįžti ir keisti</button></div>
  </section>;

  return <section className="screen-form"><Link className="back-link" href="/krepselis">← Krepšelis</Link><p className="section-kicker">Užsakymas</p><h1>Užsakymo kūrimas</h1><p className="screen-intro">Nurodykite, kam skirtas užsakymas, ir paslaugų vykdymo laiką.</p>
    <form onSubmit={toSummary}>
      <h2>Velionis</h2>
      <label>Kam skirtas užsakymas<select value={velionisId} onChange={e => setVelionisId(e.target.value)}>{velioniai?.map(v => <option key={v.id} value={v.id}>{v.vardas} {v.pavarde}</option>)}<option value="naujas">+ Naujas velionis</option></select></label>
      {velionisId === 'naujas' && <div className="form-grid">
        <label>Vardas<input value={nv.vardas} onChange={e => setNv({ ...nv, vardas: e.target.value })} required /></label>
        <label>Pavardė<input value={nv.pavarde} onChange={e => setNv({ ...nv, pavarde: e.target.value })} required /></label>
        <label>Gimimo data<input type="date" max={todayIso()} value={nv.gimimoData} onChange={e => setNv({ ...nv, gimimoData: e.target.value })} /></label>
        <label>Mirties data<input type="date" max={todayIso()} value={nv.mirtiesData} onChange={e => setNv({ ...nv, mirtiesData: e.target.value })} /></label>
        <label>Laidojimo data<input type="date" value={nv.laidojimoData} onChange={e => setNv({ ...nv, laidojimoData: e.target.value })} /></label>
      </div>}
      <h2>Prekės ir paslaugos</h2>
      <OrderLinesEditor goods={goods} setGoods={setGoods} services={services} setServices={setServices} allowAdd biudzetas={biudzetas ? Number(biudzetas) : null} />
      <div className="form-grid">
        <label>Biudžetas, € <span className="hint">(nebūtina – naudojamas kainos optimizavimui)</span><input type="number" min={0} step="0.01" value={biudzetas} onChange={e => setBiudzetas(e.target.value)} /></label>
        <label className="full">Pastabos<textarea value={pastabos} onChange={e => setPastabos(e.target.value)} /></label>
      </div>
      <ErrorNote error={error} />
      <button className="button button-primary" type="submit">Peržiūrėti santrauką →</button>
    </form></section>;
}

export default function CheckoutPage() { return <AppShell roles={['Klientas']}><Checkout /></AppShell>; }
