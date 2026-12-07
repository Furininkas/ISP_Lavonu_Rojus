'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, ApiError } from '../lib/api';
import type { Naudotojas, Role } from '../lib/types';

type AuthValue = {
  user: Naudotojas | null;
  loading: boolean;
  login: (prisijungimas: string, slaptazodis: string) => Promise<Naudotojas>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: Naudotojas | null) => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Naudotojas | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const refresh = useCallback(async () => {
    try { setUser(await api<Naudotojas>('/auth/as')); }
    catch (e) { if (e instanceof ApiError && e.status === 401) setUser(null); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback(async (prisijungimas: string, slaptazodis: string) => {
    const u = await api<Naudotojas>('/auth/prisijungimas', { body: { prisijungimas, slaptazodis } });
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    await api('/auth/atsijungimas', { method: 'POST' });
    setUser(null);
    router.push('/prisijungti');
  }, [router]);

  const value = useMemo(() => ({ user, loading, login, logout, refresh, setUser }), [user, loading, login, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Renders children only for a signed-in user (optionally with one of `roles`); otherwise sends them to login. */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!loading && !user) router.replace(`/prisijungti?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <p className="loading-note">Kraunama…</p>;
  if (roles && !roles.includes(user.tipas))
    return <section className="screen-form"><p className="section-kicker">Prieiga</p><h1>Neturite prieigos</h1><p className="screen-intro">Šis langas skirtas kitai naudotojų grupei.</p><Link className="button button-purple" href="/pagrindinis">Į pagrindinį langą →</Link></section>;
  return <>{children}</>;
}
