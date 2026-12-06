'use client';
import Link from 'next/link';
import { AppShell } from '../../components/AppShell';
import { ProductForm } from '../../components/ProductForm';

export default function NewProductPage() {
  return <AppShell roles={['Darbuotojas']}><section className="screen-form"><Link className="back-link" href="/prekes">← Grįžti į katalogą</Link><p className="section-kicker">Informacija</p><h1>Prekės kūrimo forma</h1><p className="screen-intro">Įveskite prekės informaciją, kainą ir turimą likutį.</p><ProductForm /></section></AppShell>;
}
