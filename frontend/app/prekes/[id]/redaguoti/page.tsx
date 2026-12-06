'use client';
import Link from 'next/link';
import { AppShell } from '../../../components/AppShell';
import { ProductForm } from '../../../components/ProductForm';
import { Loading, NotFoundPanel } from '../../../components/ui';
import { useLoad } from '../../../lib/api';
import type { Preke } from '../../../lib/types';

function Edit({ id }: { id: string }) {
  const { data, loading } = useLoad<Preke>(`/prekes/${id}`);
  if (loading) return <Loading />;
  if (!data) return <NotFoundPanel text="Prekė nerasta" backHref="/prekes" backLabel="Į katalogą" />;
  return <section className="screen-form"><Link className="back-link" href={`/prekes/${id}`}>← Grįžti į prekę</Link><p className="section-kicker">Informacija</p><h1>Prekės redagavimo langas</h1><p className="screen-intro">Pakeiskite prekės informaciją ir išsaugokite atnaujinimą.</p><ProductForm preke={data} /></section>;
}

export default function EditProductPage({ params }: { params: { id: string } }) { return <AppShell roles={['Darbuotojas']}><Edit id={params.id} /></AppShell>; }
