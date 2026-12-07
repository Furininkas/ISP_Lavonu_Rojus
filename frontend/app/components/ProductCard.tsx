import Link from 'next/link';
import { formatPrice } from '../lib/format';
import type { Preke } from '../lib/types';

export function ProductPhoto({ preke, className }: { preke: Preke; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return preke.nuotrauka ? <img className={className} src={preke.nuotrauka} alt={preke.pavadinimas} /> : <div className="photo-placeholder" aria-hidden="true">✦</div>;
}

export function ProductCard({ preke, index }: { preke: Preke; index: number }) {
  return <article className="catalog-card"><span>{String(index + 1).padStart(2, '0')}</span><ProductPhoto preke={preke} /><p className="card-meta">{preke.kategorija ?? 'Be kategorijos'}</p><h2>{preke.pavadinimas}</h2><p>{preke.aprasas}</p><strong>{formatPrice(preke.kaina)}</strong>{preke.likutis === 0 && <p className="stock-out">Neturime sandėlyje</p>}<Link href={`/prekes/${preke.id}`}>Peržiūrėti prekę <span>→</span></Link></article>;
}
