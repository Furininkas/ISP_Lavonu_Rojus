'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Marsrutas } from '../lib/types';

/** Draws the route on an OpenStreetMap map (Leaflet is loaded only in the browser). */
export function RouteMap({ route }: { route: Marsrutas }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import('leaflet').Map | undefined;
    let cancelled = false;
    import('leaflet').then(L => {
      if (cancelled || !ref.current) return;
      map = L.map(ref.current);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
      const line = L.polyline(route.geometrija, { color: '#5b3c88', weight: 5 }).addTo(map);
      route.taskai.forEach((t, i) => L.circleMarker([t.platuma, t.ilguma], { radius: 8, color: '#201d25', fillColor: i === 0 ? '#3EB489' : '#5b3c88', fillOpacity: 1 })
        .bindTooltip(`${i + 1}. ${t.adresas}`).addTo(map!));
      map.fitBounds(line.getBounds(), { padding: [30, 30] });
    });
    return () => { cancelled = true; map?.remove(); };
  }, [route]);
  return <div ref={ref} className="route-map" />;
}
