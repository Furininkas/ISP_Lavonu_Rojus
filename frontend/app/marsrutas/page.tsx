'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ErrorNote, Loading } from '../components/ui';
import { api, errorText, useLoad } from '../lib/api';
import { formatDuration } from '../lib/format';
import type { Marsrutas, UzsakymoEilute } from '../lib/types';

const RouteMap = dynamic(() => import('../components/RouteMap').then(m => m.RouteMap), { ssr: false });

type Vieta = { id: number; paslauga: string; vieta: string; vykdymoData: string; pradziosLaikas: string | null };

/**
 * Sudaryti palaikų transportavimo maršrutą: pick an order → its services with locations are listed →
 * the selected stops (plus optional extra addresses) go to the map provider → distance, duration and map.
 */
function Planner() {
  const { data: orders } = useLoad<UzsakymoEilute[]>('/uzsakymai');
  const active = (orders ?? []).filter(o => o.busena !== 'Atsauktas' && o.paslaugu > 0);
  const [uzsakymasId, setUzsakymasId] = useState('');
  const [vietos, setVietos] = useState<Vieta[] | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [papildomos, setPapildomos] = useState({ pradzia: '', pabaiga: '' });
  const [route, setRoute] = useState<Marsrutas | null>(null);
  const [info, setInfo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('uzsakymas');
    if (q) setUzsakymasId(q);
  }, []);
  useEffect(() => { if (!uzsakymasId && active.length) setUzsakymasId(String(active[0].id)); }, [active, uzsakymasId]);
  useEffect(() => {
    if (!uzsakymasId) return;
    setRoute(null); setError(null); setVietos(null);
    api<Vieta[]>(`/marsrutas/vietos?uzsakymasId=${uzsakymasId}`)
      .then(v => { setVietos(v); setChecked(new Set(v.map(x => x.id))); })
      .catch(e => setError(errorText(e)));
  }, [uzsakymasId]);

  const build = async () => {
    const stops = [papildomos.pradzia, ...(vietos ?? []).filter(v => checked.has(v.id)).map(v => v.vieta), papildomos.pabaiga].filter(s => s.trim());
    setBusy(true); setError(null); setRoute(null); setInfo(false);
    try { setRoute(await api<Marsrutas>('/marsrutas', { body: { uzsakymasId: uzsakymasId ? Number(uzsakymasId) : null, vietos: stops } })); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };
  const toggle = (id: number) => setChecked(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return <section className="screen-form"><p className="section-kicker">Maršrutas</p><h1>Maršruto sudarymo langas</h1><p className="screen-intro">Pasirinkite paslaugas su nurodytomis vietomis. Sistema sudarys maršrutą ir parodys jį žemėlapyje; atstumą ir trukmę galėsite peržiūrėti paspaudę „Peržiūrėti maršruto informaciją“.</p>
    {orders && active.length === 0 ? <p className="notice">Neturite užsakymų su paslaugomis, kurioms nurodyta vieta.</p> : <>
      <label>Užsakymas<select value={uzsakymasId} onChange={e => setUzsakymasId(e.target.value)}>{active.map(o => <option key={o.id} value={o.id}>#{o.numeris} · {o.velionis}</option>)}</select></label>
      <label>Pradžios adresas <span className="hint">(nebūtina, pvz. morgas ar namai)</span><input value={papildomos.pradzia} onChange={e => setPapildomos({ ...papildomos, pradzia: e.target.value })} placeholder="Miestas, gatvė" /></label>
      {vietos === null ? <Loading /> : vietos.length === 0 ? <p className="notice">Šio užsakymo paslaugoms vietos nenurodytos.</p> :
        <div className="route-options">{vietos.map(v => <label key={v.id}><input type="checkbox" checked={checked.has(v.id)} onChange={() => toggle(v.id)} /> {v.vieta} · {v.paslauga} ({v.vykdymoData} {v.pradziosLaikas ?? ''})</label>)}</div>}
      <label>Pabaigos adresas <span className="hint">(nebūtina, pvz. kapinės)</span><input value={papildomos.pabaiga} onChange={e => setPapildomos({ ...papildomos, pabaiga: e.target.value })} placeholder="Miestas, gatvė" /></label>
      <ErrorNote error={error} />
      <button className="button button-primary" type="button" onClick={build} disabled={busy}>{busy ? 'Sudaromas maršrutas…' : 'Sudaryti maršrutą'}</button>
      {route && <div className="route-results">
        {/* 8: the route on the map */}
        <RouteMap route={route} />
        {uzsakymasId && <p className="notice notice-ok">Maršrutas sudarytas ir išsaugotas užsakyme.</p>}
        {/* opt 9–10: distance and duration only when the client asks for the route information */}
        <button className="button button-plain" type="button" onClick={() => setInfo(v => !v)}>{info ? 'Slėpti maršruto informaciją' : 'Peržiūrėti maršruto informaciją'}</button>
        {info && <>
          <div className="status-grid"><article><p>Atstumas</p><strong>{route.atstumasKm} km</strong></article><article><p>Trukmė</p><strong>{formatDuration(route.trukmeMin)}</strong></article><article><p>Stotelės</p><strong>{route.taskai.length}</strong></article></div>
          <div className="route-legs">{route.atkarpos.map((a, i) => <span key={i}>{i + 1}. {a.nuo.adresas} → {a.iki.adresas}: {a.atstumasKm} km, {formatDuration(a.trukmeMin)}</span>)}</div>
        </>}
      </div>}
    </>}
  </section>;
}

export default function RoutePage() { return <AppShell roles={['Klientas', 'Darbuotojas']}><Planner /></AppShell>; }
