import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Venue, VenueType } from '../data/types';
import { distanceKm } from './geo';
import type { Coords } from './location';
import { inferStyles, norm } from './styles';

// Locales reales de OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL). Gratis y sin clave.
// Overpass da todos los locales de una zona; Photon busca por nombre mientras escribes.
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const PHOTON = 'https://photon.komoot.io/api/';
const CACHE_KEY = 'plusnight.zone';

const TYPE_BY_AMENITY: Record<string, VenueType> = {
  nightclub: 'discoteca', music_venue: 'sala', pub: 'pub', bar: 'bar', biergarten: 'bar',
};

export type City = { id: string; name: string; detail: string; latitude: number; longitude: number };

async function getJson(url: string, init: RequestInit = {}, ms = 25000, outer?: AbortSignal): Promise<any> {
  const ctrl = new AbortController();
  const abort = () => ctrl.abort();
  if (outer?.aborted) abort();
  outer?.addEventListener('abort', abort);
  const timer = setTimeout(abort, ms);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', abort);
  }
}

async function overpass(query: string, signal?: AbortSignal): Promise<Venue[]> {
  let last: unknown;
  for (const url of OVERPASS) {
    try {
      const data = await getJson(
        url,
        { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(query) },
        25000,
        signal,
      );
      // Overpass avisa de los cortes por tiempo en "remark", con la lista a medias.
      if (!data.elements?.length && data.remark) throw new Error(data.remark);
      return dedupe((data.elements as any[]).map(fromOverpass).filter((v): v is Venue => v !== null));
    } catch (e) {
      if (signal?.aborted) throw e;
      last = e;
    }
  }
  throw last;
}

const httpUrl = (u?: string) => (!u ? null : /^https?:\/\//i.test(u) ? u : /^[\w-]+(\.[\w-]+)+/.test(u) ? `https://${u}` : null);

export function fromOverpass(el: any): Venue | null {
  const t: Record<string, string> = el.tags ?? {};
  const type = TYPE_BY_AMENITY[t.amenity];
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (!type || !t.name || lat == null || lon == null) return null;
  return {
    id: el.type[0] + el.id,
    name: t.name,
    type,
    latitude: lat,
    longitude: lon,
    address: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '),
    city: t['addr:city'] ?? '',
    styles: inferStyles(type, t.name, t),
    hours: t.opening_hours ?? null,
    website: httpUrl(t.website ?? t['contact:website'] ?? t['contact:instagram'] ?? t.url),
    phone: t.phone ?? t['contact:phone'] ?? null,
  };
}

export function fromPhoton(f: any): Venue | null {
  const p = f.properties ?? {};
  const type = p.osm_key === 'amenity' ? TYPE_BY_AMENITY[p.osm_value] : undefined;
  if (!type || !p.name) return null;
  return {
    id: String(p.osm_type).toLowerCase() + p.osm_id,
    name: p.name,
    type,
    latitude: f.geometry.coordinates[1],
    longitude: f.geometry.coordinates[0],
    address: [p.street, p.housenumber].filter(Boolean).join(' '),
    city: p.city ?? p.county ?? '',
    styles: inferStyles(type, p.name),
    hours: null,
    website: null,
    phone: null,
    partial: true,
  };
}

/** Quita repetidos: mismo id, o mismo nombre a menos de 60 metros (punto y edificio del mismo local). */
export function dedupe(list: Venue[]): Venue[] {
  const out: Venue[] = [];
  const byName = new Map<string, Venue[]>();
  const ids = new Set<string>();
  for (const v of list) {
    const key = norm(v.name);
    const same = byName.get(key) ?? [];
    if (ids.has(v.id) || same.some((o) => distanceKm(o.latitude, o.longitude, v.latitude, v.longitude) < 0.06)) continue;
    ids.add(v.id);
    byName.set(key, [...same, v]);
    out.push(v);
  }
  return out;
}

// ---- Memoria de locales ya vistos, para abrir su ficha al instante ----
const known = new Map<string, Venue>();
export function remember(list: Venue[]) {
  for (const v of list) {
    const old = known.get(v.id);
    if (!old || old.partial || !v.partial) known.set(v.id, v);
  }
}
export const recall = (id: string) => known.get(id) ?? null;

// ---- Zona ----
type Zone = { center: Coords; venues: Venue[]; at: number };
const zones: Zone[] = [];
let zonesLoaded: Promise<void> | null = null;
const FRESH = 24 * 3600 * 1000;

function loadSavedZone() {
  zonesLoaded ??= AsyncStorage.getItem(CACHE_KEY)
    .then((raw) => {
      if (raw) zones.push(JSON.parse(raw));
    })
    .catch(() => {});
  return zonesLoaded;
}

const around = (r: number, c: Coords) => `(around:${r},${c.latitude.toFixed(5)},${c.longitude.toFixed(5)})`;

/** Discotecas, salas, pubs y bares alrededor de un punto. En sitios con poca oferta amplía el radio. */
export async function venuesNear(center: Coords, signal?: AbortSignal): Promise<Venue[]> {
  await loadSavedZone();
  const near = zones.find(
    (z) => distanceKm(z.center.latitude, z.center.longitude, center.latitude, center.longitude) < 0.4,
  );
  if (near && Date.now() - near.at < FRESH) {
    remember(near.venues);
    return near.venues;
  }
  try {
    let venues: Venue[] = [];
    for (const [clubs, bars] of [[6000, 1200], [30000, 12000]]) {
      venues = await overpass(
        `[out:json][timeout:20];
nwr${around(clubs, center)}[amenity~"^(nightclub|music_venue)$"][name];out center 150;
nwr${around(bars, center)}[amenity~"^(pub|biergarten)$"][name];out center 150;
nwr${around(bars, center)}[amenity=bar][name];out center 400;`,
        signal,
      );
      if (venues.length >= 15) break;
    }
    const zone = { center, venues, at: Date.now() };
    zones.unshift(zone);
    zones.length = Math.min(zones.length, 8);
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(zone)).catch(() => {});
    remember(venues);
    return venues;
  } catch (e) {
    if (near && !signal?.aborted) return near.venues; // sin conexión: mejor lo guardado que nada
    throw e;
  }
}

/** Datos completos de un local por su identificador. */
export async function venueById(id: string, signal?: AbortSignal): Promise<Venue | null> {
  const kind = { n: 'node', w: 'way', r: 'relation' }[id[0]];
  if (!kind || !/^\d+$/.test(id.slice(1))) return null;
  const [v] = await overpass(`[out:json][timeout:15];${kind}(${id.slice(1)});out center;`, signal);
  if (v) remember([v]);
  return v ?? null;
}

// ---- Buscador por texto ----
export function matchesName(v: Venue, query: string): boolean {
  const hay = norm(`${v.name} ${v.address} ${v.city}`);
  return norm(query).split(/\s+/).every((w) => hay.includes(w));
}

/** "copernico" -> "c[oóòöô]p[eé…]rn…": Overpass distingue acentos y así los aceptamos todos. */
export function accentRegex(query: string): string {
  const groups: Record<string, string> = { a: 'aáàäâã', e: 'eéèëê', i: 'iíìïî', o: 'oóòöôõ', u: 'uúùüû', n: 'nñ', c: 'cç' };
  return norm(query)
    .replace(/[^a-z0-9\s]/g, '.')
    .replace(/[aeiounc]/g, (l) => `[${groups[l]}${groups[l].toUpperCase()}]`)
    .replace(/\s+/g, '.*');
}

const photonUrl = (q: string, near: Coords | null, extra: string[]) =>
  PHOTON + '?' + [`q=${encodeURIComponent(q)}`, ...(near ? [`lat=${near.latitude.toFixed(4)}`, `lon=${near.longitude.toFixed(4)}`] : []), ...extra].join('&');

export async function searchByName(query: string, near: Coords | null, signal?: AbortSignal): Promise<Venue[]> {
  const q = query.trim();
  let quick: Venue[] = [];
  let failed: unknown = null;
  try {
    const tags = Object.keys(TYPE_BY_AMENITY).map((a) => `osm_tag=amenity:${a}`);
    const data = await getJson(photonUrl(q, near, ['limit=25', ...tags]), {}, 9000, signal);
    quick = dedupe((data.features as any[]).map(fromPhoton).filter((v): v is Venue => v !== null));
  } catch (e) {
    if (signal?.aborted) throw e;
    failed = e;
  }
  const exact = quick.filter((v) => matchesName(v, q));
  const rest = quick.filter((v) => !exact.includes(v));

  // Si el buscador rápido no lo tiene, se mira directamente en el mapa de la zona.
  if (exact.length === 0 && near && norm(q).length >= 4) {
    try {
      const found = await overpass(
        `[out:json][timeout:15];nwr${around(30000, near)}[amenity~"^(nightclub|music_venue|pub|bar|biergarten)$"][name~"${accentRegex(q)}",i];out center 25;`,
        signal,
      );
      exact.push(...found);
      failed = null;
    } catch (e) {
      if (signal?.aborted) throw e;
      failed ??= e;
    }
  }
  if (failed && exact.length === 0 && rest.length === 0) throw failed;
  const all = dedupe([...exact, ...rest]);
  remember(all);
  return all;
}

export async function searchCities(query: string, near: Coords | null, signal?: AbortSignal): Promise<City[]> {
  const data = await getJson(photonUrl(query.trim(), near, ['limit=6', 'layer=city', 'location_bias_scale=1']), {}, 9000, signal);
  const q = norm(query);
  const seen = new Set<string>();
  return (data.features as any[])
    .map((f) => ({
      id: `${f.properties.osm_type}${f.properties.osm_id}`,
      name: f.properties.name as string,
      detail: [f.properties.state ?? f.properties.county, f.properties.country].filter(Boolean).join(', '),
      latitude: f.geometry.coordinates[1],
      longitude: f.geometry.coordinates[0],
    }))
    .filter((c) => {
      const key = `${c.name}|${c.detail}`;
      if (!c.name || !norm(c.name).startsWith(q) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
}
