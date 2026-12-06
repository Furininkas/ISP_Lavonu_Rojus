import type { Busena, Role } from './types';

const money = new Intl.NumberFormat('lt-LT', { style: 'currency', currency: 'EUR' });
export function formatPrice(price: number) { return money.format(price); }

export function formatDuration(min: number) {
  if (!min) return '—';
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} val.${m ? ` ${m} min.` : ''}` : `${m} min.`;
}

export const busenaLabel: Record<Busena, string> = {
  Naujas: 'Naujas', Patvirtintas: 'Patvirtintas', Apmoketas: 'Apmokėtas', Atsauktas: 'Atšauktas',
};

export const roleLabel: Record<Role, string> = { Klientas: 'Klientas', Darbuotojas: 'Darbuotojas', Tiekejas: 'Tiekėjas' };

export function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const months = ['SAU', 'VAS', 'KOV', 'BAL', 'GEG', 'BIR', 'LIE', 'RGP', 'RGS', 'SPA', 'LAP', 'GRU'];
export function monthShort(iso: string) { return months[Number(iso.slice(5, 7)) - 1] ?? ''; }

export function daysUntil(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const now = new Date(); now.setHours(0, 0, 0, 0);
  return Math.round((target - now.getTime()) / 86400000);
}
