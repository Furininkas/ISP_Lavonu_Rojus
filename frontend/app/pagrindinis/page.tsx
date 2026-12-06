'use client';
import Link from 'next/link';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../components/AuthState';
import type { Role } from '../lib/types';

const areas: [string, string, string, Role[]?][] = [
  ['Profilis', 'Peržiūrėkite ir atnaujinkite savo kontaktinę informaciją.', '/profilis'],
  ['Paslaugos', 'Pasirinkite paslaugą arba valdykite teikiamas paslaugas.', '/paslaugos'],
  ['Prekių katalogas', 'Ieškokite, peržiūrėkite ir tvarkykite prekes.', '/prekes'],
  ['Užsakymai', 'Peržiūrėkite užsakymus, sąskaitas ir pasirinkimus.', '/uzsakymai'],
  ['Tvarkaraštis', 'Peržiūrėkite suplanuotas paslaugas ir jų laikus.', '/tvarkarastis'],
  ['Maršrutas', 'Sudarykite palaikų transportavimo maršrutą.', '/marsrutas', ['Klientas', 'Darbuotojas']],
  ['Priminimai', 'Artėjančios atminimo datos ir priminimai el. paštu.', '/paskyra/priminimai', ['Klientas', 'Darbuotojas']],
  ['Mano paskyra', 'Užsakymų, priminimų ir artimųjų suvestinė.', '/paskyra', ['Klientas']],
  ['Tiekėjo erdvė', 'Jūsų paslaugos, artėjantys darbai ir pajamos.', '/tiekejas', ['Tiekejas']],
  ['Administravimas', 'Sistemos rodikliai ir naudotojų valdymas.', '/administravimas', ['Darbuotojas']],
];

function Hub() {
  const { user } = useAuth();
  const visible = areas.filter(([, , , roles]) => !roles || (user && roles.includes(user.tipas)));
  return <><section className="app-heading"><div><p className="section-kicker">Pagrindinis langas</p><h1>Sveiki sugrįžę, {user?.vardas}.</h1></div><p>Pasirinkite sritį, kurią norite peržiūrėti ar tvarkyti.</p></section>
    <section className="hub-grid">{visible.map(([title, text, href], index) => <Link className="hub-card" href={href} key={title}><span>{String(index + 1).padStart(2, '0')}</span><h2>{title}</h2><p>{text}</p><b>Atidaryti →</b></Link>)}</section></>;
}

export default function MainPage() { return <AppShell><Hub /></AppShell>; }
