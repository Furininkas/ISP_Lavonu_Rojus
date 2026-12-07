'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Role } from '../lib/types';
import { RequireAuth, useAuth } from './AuthState';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';
import { Pranesimas } from './ui';

type Section = [label: string, href: string, roles?: Role[]];
const sections: Section[] = [
  ['Pagrindinis', '/pagrindinis'],
  ['Profilis', '/profilis'],
  ['Paslaugos', '/paslaugos'],
  ['Katalogas', '/prekes'],
  ['Užsakymai', '/uzsakymai'],
  ['Tvarkaraštis', '/tvarkarastis'],
  ['Maršrutas', '/marsrutas', ['Klientas', 'Darbuotojas']],
  ['Priminimai', '/paskyra/priminimai', ['Klientas', 'Darbuotojas']],
  ['Tiekėjo erdvė', '/tiekejas', ['Tiekejas']],
  ['Administravimas', '/administravimas', ['Darbuotojas']],
];

/**
 * Layout for system screens. `auth` (default true) requires a login; `roles` limits the screen to some user types.
 * Public catalogue pages pass auth={false} and only show the system bar to signed-in users.
 */
export function AppShell({ children, auth = true, roles }: { children: React.ReactNode; auth?: boolean; roles?: Role[] }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const visible = sections.filter(([, , r]) => !r || (user && r.includes(user.tipas)));
  return <>
    <SiteHeader />
    {user && <div className="app-bar"><nav className="container" aria-label="Sistemos navigacija">{visible.map(([label, href]) =>
      <Link href={href} key={href} className={pathname === href || (href !== '/pagrindinis' && pathname.startsWith(href + '/')) ? 'active' : undefined}>{label}</Link>)}</nav></div>}
    <main className="app-main container"><Pranesimas />{auth ? <RequireAuth roles={roles}>{children}</RequireAuth> : children}</main>
    <SiteFooter />
  </>;
}
