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

/** Editable table of goods and service lines; with `allowAdd` lets the user add catalogue items. */
export function OrderLinesEditor({ goods, setGoods, services, setServices, allowAdd }: {
  goods: GoodsLine[]; setGoods: (g: GoodsLine[]) => void;
  services: ServiceLine[]; setServices: (s: ServiceLine[]) => void; allowAdd?: boolean;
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
    setServices([...services, { key: `n${Date.now()}`, paslaugaId: p.id, title: p.pavadinimas, price: p.kaina, kiekis: 1, vykdymoData: todayIso(3), pradziosLaikas: '10:00', vieta: p.vieta ?? '' }]);
    setAddService('');
  };

  return <div className="table-wrap"><table className="data-table">
    <thead><tr><th>Pavadinimas</th><th>Kiekis</th><th>Data</th><th>Laikas</th><th>Vieta</th><th className="num">Suma</th><th /></tr></thead>
    <tbody>
      {goods.map((g, i) => <tr key={`g${g.prekeId}`}><td>{g.title}<br /><span className="hint">Prekė · {formatPrice(g.price)}</span></td>
        <td><input className="qty-input" type="number" min={1} value={g.kiekis} onChange={e => updG(i, { kiekis: Math.max(1, Number(e.target.value) || 1) })} /></td>
        <td colSpan={3} className="hint">—</td><td className="num">{formatPrice(g.price * g.kiekis)}</td>
        <td><button className="link-button" type="button" onClick={() => setGoods(goods.filter((_, j) => j !== i))}>Pašalinti</button></td></tr>)}
      {services.map((s, i) => <tr key={s.key}><td>{s.title}<br /><span className="hint">Paslauga · {formatPrice(s.price)}</span></td>
        <td><input className="qty-input" type="number" min={1} value={s.kiekis} onChange={e => updS(i, { kiekis: Math.max(1, Number(e.target.value) || 1) })} /></td>
        <td><input type="date" min={todayIso()} value={s.vykdymoData} onChange={e => updS(i, { vykdymoData: e.target.value })} required /></td>
        <td><input type="time" value={s.pradziosLaikas} onChange={e => updS(i, { pradziosLaikas: e.target.value })} /></td>
        <td><input value={s.vieta} onChange={e => updS(i, { vieta: e.target.value })} placeholder="Adresas" /></td>
        <td className="num">{formatPrice(s.price * s.kiekis)}</td>
        <td><button className="link-button" type="button" onClick={() => setServices(services.filter((_, j) => j !== i))}>Pašalinti</button></td></tr>)}
      {goods.length + services.length === 0 && <tr><td colSpan={7} className="hint">Užsakyme nėra prekių ar paslaugų.</td></tr>}
    </tbody>
    <tfoot><tr className="table-foot"><td colSpan={5}>Iš viso (su PVM)</td><td className="num">{formatPrice(linesTotal(goods, services))}</td><td /></tr></tfoot>
  </table>
    {allowAdd && <div className="filter-bar" style={{ marginTop: 16 }}>
      <label>Pridėti prekę<select value={addGoods} onChange={e => setAddGoods(e.target.value)}><option value="">Pasirinkite…</option>{prekes?.filter(p => p.likutis > 0).map(p => <option key={p.id} value={p.id}>{p.pavadinimas} – {formatPrice(p.kaina)}</option>)}</select></label>
      <button className="button button-plain" type="button" onClick={doAddGoods} disabled={!addGoods}>Pridėti</button>
      <label>Pridėti paslaugą<select value={addService} onChange={e => setAddService(e.target.value)}><option value="">Pasirinkite…</option>{paslaugos?.map(p => <option key={p.id} value={p.id}>{p.pavadinimas} – {formatPrice(p.kaina)}</option>)}</select></label>
      <button className="button button-plain" type="button" onClick={doAddService} disabled={!addService}>Pridėti</button>
    </div>}
  </div>;
}
