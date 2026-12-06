'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import { DashboardCards, ErrorNote, Loading } from '../components/ui';
import { api, errorText, useLoad } from '../lib/api';
import { roleLabel } from '../lib/format';
import type { Kortele, Naudotojas } from '../lib/types';

function Admin() {
  const { user } = useAuth();
  const { data: cards, loading } = useLoad<Kortele[]>('/suvestine');
  const { data: users, setData: setUsers, error } = useLoad<Naudotojas[]>('/admin/naudotojai');
  const [actionError, setActionError] = useState<string | null>(null);
  const toggle = async (n: Naudotojas) => {
    setActionError(null);
    try { const updated = await api<Naudotojas>(`/admin/naudotojai/${n.id}/aktyvumas`, { method: 'PUT', body: { aktyvus: !n.busena } }); setUsers(users!.map(u => u.id === n.id ? updated : u)); }
    catch (err) { setActionError(errorText(err)); }
  };
  return <section className="dashboard-page"><p className="section-kicker">Paskyra</p><h1>Administravimas</h1><p className="dashboard-intro">Sistemos apžvalga ir svarbiausi valdymo rodikliai vienoje vietoje.</p>
    {loading ? <Loading /> : cards && <DashboardCards cards={cards} />}
    <div className="form-actions" style={{ margin: '24px 0' }}><Link className="button button-plain" href="/uzsakymai?busena=Naujas">Laukiantys užsakymai</Link><Link className="button button-plain" href="/prekes/nauja">Kurti prekę</Link><Link className="button button-plain" href="/tvarkarastis/eksportas">Eksportuoti tvarkaraštį</Link><Link className="button button-plain" href="/paskyra/priminimai">Priminimai</Link></div>
    <h2>Naudotojai</h2>
    <ErrorNote error={error ?? actionError} />
    <div className="table-wrap"><table className="data-table"><thead><tr><th>Vardas</th><th>El. paštas</th><th>Tipas</th><th>Paskutinis prisijungimas</th><th>Būsena</th><th /></tr></thead><tbody>
      {users?.map(n => <tr key={n.id} className={n.busena ? undefined : 'user-row-blocked'}><td>{n.vardas} {n.pavarde}<br /><span className="hint">@{n.slapyvardis}</span></td><td>{n.elPastas}</td><td>{roleLabel[n.tipas]}</td><td>{n.paskutinioPrisijungimoData ?? '—'}</td><td>{n.busena ? 'Aktyvi' : 'Užblokuota'}</td>
        <td>{n.id !== user?.id && <button className="link-button" type="button" onClick={() => toggle(n)}>{n.busena ? 'Užblokuoti' : 'Atblokuoti'}</button>}</td></tr>)}
    </tbody></table></div></section>;
}

export default function AdminPage() { return <AppShell roles={['Darbuotojas']}><Admin /></AppShell>; }
