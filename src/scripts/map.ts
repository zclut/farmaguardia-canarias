import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Farmacia } from '../lib/types';
import { CRUZ, TEL } from '../lib/card';
let m: L.Map, capa: L.LayerGroup, clave = '', alPulsar: (id: string) => void;
export function crear(el: HTMLElement, cb: (id: string) => void) {
  alPulsar = cb;
  m = L.map(el, { zoomSnap: 0.5, minZoom: 7, maxZoom: 18 }).setView([28.3, -16.5], 8); m.zoomControl.setPosition('topright');
  L.tileLayer('https://www.ign.es/wmts/ign-base?layer=IGNBaseTodo&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={z}&TileCol={x}&TileRow={y}', { maxZoom: 18, attribution: 'Mapa: <a href="https://www.ign.es/">Instituto Geográfico Nacional</a>, CC BY 4.0' }).addTo(m);
  capa = L.layerGroup().addTo(m);
}
export function pintar(l: { f: Farmacia; loc: boolean }[], yo: [number, number] | null, elegida: string, k: string, todas: Farmacia[]) {
  m.invalidateSize({ animate: false }); capa.clearLayers(); const p: [number, number][] = [];
  for (const { f, loc } of l) { if (!f.lat) continue; const c: [number, number] = [f.lat, f.lon!]; p.push(c);
    L.marker(c, { title: f.n, alt: `${f.n}, ${f.zona}`, zIndexOffset: f.id === elegida ? 999 : 0, icon: L.divIcon({ className: `pin${loc ? ' loc' : ''}${f.id === elegida ? ' sel' : ''}`, html: loc ? TEL : CRUZ, iconSize: [36, 36] }) }).on('click', () => alPulsar(f.id)).addTo(capa); }
  if (yo) L.marker(yo, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'yo', iconSize: [22, 22] }) }).addTo(capa);
  if (k === clave) return; clave = k; // solo reencuadra al cambiar el filtro, para respetar el zoom del usuario
  const v = yo && p.length ? [...p.slice(0, 3), yo] : p.length ? p : todas.filter((f) => f.lat).map((f): [number, number] => [f.lat!, f.lon!]);
  if (v.length) m.fitBounds(v, { padding: [45, 45], maxZoom: 15, animate: false });
}
export const centrar = (c: [number, number]) => m.setView(c, Math.max(m.getZoom(), 15));
