'use client';

import Link from 'next/link';
import { SiteFooter } from '../../components/SiteFooter';
import { SiteHeader } from '../../components/SiteHeader';
import { useQueryParam } from '../../lib/api';

export default function ConfirmationPage() {
  const { value: id } = useQueryParam('id');
  return <><SiteHeader /><main className="confirmation-page container"><p className="section-kicker">Užsakymas pateiktas</p><h1>Ačiū. Viskas<br /><em>aiškiai suplanuota.</em></h1><p>Gavome jūsų užsakymą. Netrukus susisieksime, kad suderintume tolesnius žingsnius.</p><div className="form-actions">{id && <Link className="button button-primary" href={`/uzsakymai/${id}`}>Peržiūrėti užsakymą →</Link>}<Link className="button button-purple" href="/pagrindinis">Į pagrindinį langą →</Link></div></main><SiteFooter /></>;
}
