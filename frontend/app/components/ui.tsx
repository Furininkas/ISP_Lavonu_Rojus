'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { busenaLabel } from '../lib/format';
import type { Busena, Kortele } from '../lib/types';

export function Loading({ text = 'Kraunama…' }: { text?: string }) { return <p className="loading-note">{text}</p>; }

export function ErrorNote({ error }: { error: string | null | undefined }) {
  return error ? <p className="form-error" role="alert">{error}</p> : null;
}

export function StatusBadge({ busena }: { busena: Busena }) {
  return <span className={`status-badge status-${busena.toLowerCase()}`}>{busenaLabel[busena]}</span>;
}

export function NotFoundPanel({ text, backHref, backLabel }: { text: string; backHref: string; backLabel: string }) {
  return <section className="screen-form"><p className="section-kicker">Nerasta</p><h1>{text}</h1><Link className="button button-purple" href={backHref}>{backLabel} →</Link></section>;
}

export function DashboardCards({ cards }: { cards: Kortele[] }) {
  return <div className="dashboard-grid">{cards.map(c => <article key={c.pavadinimas}><p>{c.pavadinimas}</p><strong>{c.reiksme}</strong><span>{c.pastaba}</span></article>)}</div>;
}

export function SuccessPanel({ title, text, href, label, children }: { title: string; text?: string; href?: string; label?: string; children?: React.ReactNode }) {
  return <div className="success-panel"><h2>{title}</h2>{text && <p>{text}</p>}{children}{href && <Link className="button button-purple" href={href}>{label ?? 'Grįžti'} →</Link>}</div>;
}

/**
 * Success message passed to the next window as `?pranesimas=…` – the sequence diagrams often end with
 * "pateikia X langą ir sėkmės pranešimą".
 */
export function Pranesimas() {
  const pathname = usePathname();
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = q.get('pranesimas');
    // only set when present: React strict mode runs this effect twice and the 2nd run no longer sees the parameter
    if (t) {
      setText(t); q.delete('pranesimas'); window.history.replaceState(null, '', pathname + (q.size ? `?${q}` : '')); }
  }, [pathname]);
  if (!text) return null;
  return <p className="notice notice-ok flash" role="status">{text}<button type="button" className="link-button" aria-label="Uždaryti" onClick={() => setText(null)}>×</button></p>;
}

/** Builds a URL that shows a success message in the target window. */
export const suPranesimu = (href: string, text: string) => `${href}${href.includes('?') ? '&' : '?'}pranesimas=${encodeURIComponent(text)}`;
