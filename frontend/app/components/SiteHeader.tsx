'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from './AuthState';
import { useCart } from './CartState';

const navigation = [['Paslaugos', '/paslaugos'], ['Prekės', '/prekes'], ['Apie mus', '/apie-mus']];
export function SiteHeader() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  // employees and suppliers do not place orders, so they get no cart
  const showCart = !user || user.tipas === 'Klientas';
  return <header className="site-header"><nav className="nav container" aria-label="Pagrindinė navigacija"><Link className="brand" href="/" aria-label="Lavonų rojus – pradžia" onClick={closeMenu}><span className="brand-mark">LR</span><span>Lavonų rojus</span></Link><div className="nav-links">{navigation.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</div><div className="nav-actions">{showCart && <Link className="cart-link" href="/krepselis">Užsakymas <span>{count}</span></Link>}{user ? <><Link className="login-link" href="/pagrindinis">{user.vardas} <span>↗</span></Link><button className="login-link link-button" type="button" onClick={logout}>Atsijungti</button></> : <><Link className="login-link" href="/registracija">Registracija <span>↗</span></Link><Link className="login-link" href="/prisijungti">Prisijungti <span>↗</span></Link></>}</div><button className="menu-toggle" type="button" aria-label={menuOpen ? 'Uždaryti meniu' : 'Atidaryti meniu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><i /><i /></button></nav>{menuOpen && <div className="mobile-menu"><div className="container"><div className="mobile-menu-links">{navigation.map(([label, href], index) => <Link href={href} onClick={closeMenu} key={href}><span>0{index + 1}</span>{label}</Link>)}</div><div className="mobile-menu-actions">{showCart && <Link href="/krepselis" onClick={closeMenu}>Jūsų užsakymas <b>{count}</b></Link>}{user ? <><Link href="/pagrindinis" onClick={closeMenu}>Mano erdvė →</Link><button className="link-button" type="button" onClick={() => { closeMenu(); logout(); }}>Atsijungti →</button></> : <><Link href="/registracija" onClick={closeMenu}>Registracija →</Link><Link href="/prisijungti" onClick={closeMenu}>Prisijungti →</Link></>}</div></div></div>}</header>;
}
