'use client';

import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Options = { method?: string; body?: unknown; form?: FormData };

/** Calls the backend through the Next.js proxy. Throws ApiError with the server's Lithuanian message. */
export async function api<T = unknown>(path: string, { method, body, form }: Options = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: method ?? (body !== undefined || form ? 'POST' : 'GET'),
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok) {
    const message = data?.klaida
      ?? (data?.errors ? 'Užpildykite visus privalomus laukus teisingai.' : null)
      ?? (res.status === 401 ? 'Prisijunkite, kad galėtumėte tęsti.' : res.status === 403 ? 'Neturite teisių šiam veiksmui.'
        : res.status >= 500 ? 'Serverio klaida. Patikrinkite, ar paleistas backend.' : `Klaida (${res.status}).`);
    throw new ApiError(res.status, message);
  }
  return data as T;
}

/** Loads `path` on mount (and whenever it changes). Pass null to skip loading. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const reload = useCallback(async () => {
    if (path === null) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : 'Klaida'); }
    finally { setLoading(false); }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, setData, error, loading, reload };
}

/** Reads a query-string parameter on the client (avoids the Suspense requirement of useSearchParams). */
export function useQueryParam(name: string) {
  const [value, setValue] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setValue(new URLSearchParams(window.location.search).get(name)); setReady(true); }, [name]);
  return { value, ready };
}

export function errorText(e: unknown) { return e instanceof Error ? e.message : 'Įvyko klaida.'; }
