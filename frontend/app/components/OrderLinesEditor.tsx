'use client';
import { useState } from 'react';
import { useLoad } from '../lib/api';
import { formatPrice, todayIso } from '../lib/format';
import type { Paslauga, Preke } from '../lib/types';

export type GoodsLine = { prekeId: number; title: string; price: number; kiekis: number };
export type ServiceLine = { key: string; paslaugaId: number; title: string; price: number; kiekis: number; vykdymoData: string; pradziosLaikas: string; vieta: string };

export function linesTotal(goods: GoodsLine[], services: ServiceLine[]) {
  return goods.reduce((s, g) => s + g.price * g.kiekis, 0) + services.reduce((s, x) => s + x.price * x.kiekis, 0);
}

export function toDtoLines(goods: GoodsLine[], services: ServiceLine[]) {
  return {
    prekes: goods.map(g => ({ prekeId: g.prekeId, kiekis: g.kiekis })),
    paslaugos: services.map(s => ({ paslaugaId: s.paslaugaId, kiekis: s.kiekis, vykdymoData: s.vykdymoData, pradziosLaikas: s.pradziosLaikas || null, vieta: s.vieta || null })),
  };
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return <div className="ole-stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1} aria-label="Mažinti">−</button>
    <input type="number" min={1} value={value} onChange={e => onChange(Math.max(1, Number(e.target.value) || 1))} aria-label={label} />
    <button type="button" onClick={() => onChange(value + 1)} aria-label="Didinti">+</button>
  </div>;
}

function groupBy<T>(items: T[], key: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const i of items) { const k = key(i); m.set(k, [...(m.get(k) ?? []), i]); }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, 'lt'));
}

/** Goods and service lines of an order: quantities, service date/time/place, adding catalogue items, totals. */
export function OrderLinesEditor({ goods, setGoods, services, setServices, allowAdd, biudzetas }: {
  goods: GoodsLine[]; setGoods: (g: GoodsLine[]) => void;
  services: ServiceLine[]; setServices: (s: ServiceLine[]) => void; allowAdd?: boolean; biudzetas?: number | null;
}) {
  const { data: prekes } = useLoad<Preke[]>(allowAdd ? '/prekes' : null);
  const { data: paslaugos } = useLoad<Paslauga[]>(allowAdd ? '/paslaugos' : null);
  const [addGoods, setAddGoods] = useState('');
  const [addService, setAddService] = useState('');
  const updG = (i: number, patch: Partial<GoodsLine>) => setGoods(goods.map((g, j) => j === i ? { ...g, ...patch } : g));
  const updS = (i: number, patch: Partial<ServiceLine>) => setServices(services.map((s, j) => j === i ? { ...s, ...patch } : s));

  const doAddGoods = () => {
    const p = prekes?.find(x => x.id === Number(addGoods)); if (!p) return;
    const existing = goods.findIndex(g => g.prekeId === p.id);
    if (existing >= 0) updG(existing, { kiekis: goods[existing].kiekis + 1 });
    else setGoods([...goods, { prekeId: p.id, title: p.pavadinimas, price: p.kaina, kiekis: 1 }]);
    setAddGoods('');
  };
  const doAddService = () => {
    const p = paslaugos?.find(x => x.id === Number(addService)); if (!p) return;
    // new services start on the same day as the first service already in the order
    const data = services[0]?.vykdymoData ?? todayIso(3);
    setServices([...services, { key: `n${Date.now()}`, paslaugaId: p.id, title: p.pavadinimas, price: p.kaina, kiekis: 1, vykdymoData: data, pradziosLaikas: '10:00', vieta: p.vieta ?? '' }]);
    setAddService('');
  };

  const prekiuSuma = goods.reduce((s, g) => s + g.price * g.kiekis, 0);
  const paslauguSuma = services.reduce((s, x) => s + x.price * x.kiekis, 0);
  const viso = prekiuSuma + paslauguSuma;
  const pvm = viso * 0.21 / 1.21;
  const virsija = biudzetas != null && biudzetas > 0 && viso > biudzetas;

  return <div className="ole">
    <section className="ole-section">
      <header className="ole-head"><h3>Prekės</h3><span>{goods.length} poz. · {formatPrice(prekiuSuma)}</span></header>
      {goods.length === 0 && <p className="ole-empty">Užsakyme prekių nėra.</p>}
      {goods.map((g, i) => <div className="ole-row" key={`g${g.prekeId}`}>
        <div className="ole-name"><b>{g.title}</b><span>{formatPrice(g.price)} / vnt.</span></div>
        <Stepper value={g.kiekis} onChange={v => updG(i, { kiekis: v })} label={`${g.title} kiekis`} />
        <strong className="ole-sum">{formatPrice(g.price * g.kiekis)}</strong>
        <button className="ole-remove" type="button" onClick={() => setGoods(goods.filter((_, j) => j !== i))} aria-label={`Pašalinti ${g.title}`} title="Pašalinti">×</button>
      </div>)}
      {allowAdd && <div className="ole-add">
        <select value={addGoods} onChange={e => setAddGoods(e.target.value)} aria-label="Pasirinkite prekę">
          <option value="">Pasirinkite prekę…</option>
          {groupBy(prekes ?? [], p => p.kategorija ?? 'Kita').map(([k, items]) => <optgroup key={k} label={k}>
            {items.map(p => <option key={p.id} value={p.id} disabled={p.likutis <= 0}>{p.pavadinimas} – {formatPrice(p.kaina)}{p.likutis <= 0 ? ' (nėra sandėlyje)' : ''}</option>)}
          </optgroup>)}
        </select>
        <button className="button button-plain" type="button" onClick={doAddGoods} disabled={!addGoods}>+ Pridėti prekę</button>
      </div>}
    </section>

    <section className="ole-section">
      <header className="ole-head"><h3>Paslaugos</h3><span>{services.length} poz. · {formatPrice(paslauguSuma)}</span></header>
      {services.length === 0 && <p className="ole-empty">Užsakyme paslaugų nėra.</p>}
      {services.map((s, i) => <div className="ole-card" key={s.key}>
        <div className="ole-row ole-row-flat">
          <div className="ole-name"><b>{s.title}</b><span>{formatPrice(s.price)} / vnt.</span></div>
          <strong className="ole-sum">{formatPrice(s.price * s.kiekis)}</strong>
          <button className="ole-remove" type="button" onClick={() => setServices(services.filter((_, j) => j !== i))} aria-label={`Pašalinti ${s.title}`} title="Pašalinti">×</button>
        </div>
        <div className="ole-fields">
          <label>Data<input type="date" min={todayIso()} value={s.vykdymoData} onChange={e => updS(i, { vykdymoData: e.target.value })} required /></label>
          <label>Pradžios laikas<input type="time" value={s.pradziosLaikas} onChange={e => updS(i, { pradziosLaikas: e.target.value })} /></label>
          <label>Kiekis<Stepper value={s.kiekis} onChange={v => updS(i, { kiekis: v })} label={`${s.title} kiekis`} /></label>
          <label className="ole-wide">Vieta<input value={s.vieta} onChange={e => updS(i, { vieta: e.target.value })} placeholder="Miestas, gatvė, namo nr." /></label>
        </div>
      </div>)}
      {allowAdd && <div className="ole-add">
        <select value={addService} onChange={e => setAddService(e.target.value)} aria-label="Pasirinkite paslaugą">
          <option value="">Pasirinkite paslaugą…</option>
          {groupBy(paslaugos ?? [], p => p.tipas ?? 'Kita').map(([k, items]) => <optgroup key={k} label={k}>
            {items.map(p => <option key={p.id} value={p.id}>{p.pavadinimas} – {formatPrice(p.kaina)} · {p.tiekejas}</option>)}
          </optgroup>)}
        </select>
        <button className="button button-plain" type="button" onClick={doAddService} disabled={!addService}>+ Pridėti paslaugą</button>
      </div>}
    </section>

    <div className="ole-total">
      <div><span>Prekės</span><b>{formatPrice(prekiuSuma)}</b></div>
      <div><span>Paslaugos</span><b>{formatPrice(paslauguSuma)}</b></div>
      <div><span>Iš jų PVM (21 %)</span><b>{formatPrice(pvm)}</b></div>
      <div className="ole-grand"><span>Iš viso su PVM</span><b>{formatPrice(viso)}</b></div>
    </div>
    {virsija && <p className="notice ole-warn">Suma viršija nurodytą {formatPrice(biudzetas!)} biudžetą {formatPrice(viso - biudzetas!)}. Išsaugoję užsakymą galite pasinaudoti kainos optimizavimu.</p>}
  </div>;
}
