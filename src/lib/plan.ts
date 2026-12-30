import type { Venue } from '../data/types';
import { distanceKm } from './geo';
import { isOpenAt } from './hours';
import type { Coords } from './location';

export type Mood = 'bailar' | 'directo' | 'tranquilo' | 'sorpresa';
export type Stop = { venue: Venue; time: string; walkMin: number; title: string };

type Slot = { title: string; hour: number; minute: number; fits: (v: Venue, styles: string[]) => number };

const has = (styles: string[], wanted: string[]) => wanted.filter((w) => styles.includes(w)).length;
const calm = ['tranquilo', 'cócteles', 'vinos', 'cerveza artesana', 'terraza', 'azotea', 'romántico', 'jazz'];

// "fits" devuelve los puntos del local para esa parada; 0 = no vale.
const first: Slot = { title: 'Para empezar', hour: 21, minute: 30, fits: (v, s) => (v.type === 'bar' ? 2 + has(s, calm) * 0.6 : v.type === 'pub' ? 1.5 : 0) };
const SLOTS: Record<Exclude<Mood, 'sorpresa'>, Slot[]> = {
  bailar: [
    first,
    { title: 'Para calentar', hour: 23, minute: 30, fits: (v) => (v.type === 'pub' ? 3 : v.type === 'bar' ? 1.5 : 0) },
    { title: 'Para bailar', hour: 1, minute: 30, fits: (v) => (v.type === 'discoteca' ? 4 : 0) },
  ],
  directo: [
    first,
    { title: 'Para escuchar', hour: 22, minute: 30, fits: (v, s) => (v.type === 'sala' ? 5 : s.includes('en directo') ? 4 : has(s, ['jazz', 'rock', 'flamenco', 'indie']) ? 2 : 0) },
    { title: 'La última', hour: 0, minute: 30, fits: (v) => (v.type === 'pub' ? 3 : v.type === 'bar' ? 1.5 : 0) },
  ],
  tranquilo: [
    first,
    { title: 'Para quedarse', hour: 23, minute: 0, fits: (v, s) => (v.type === 'pub' ? 2.5 + has(s, calm) * 0.6 : v.type === 'bar' ? 1 + has(s, calm) * 0.6 : 0) },
  ],
};

/** Monta la noche: elige cada parada por ambiente, gustos, horario y cercanía a la anterior. */
export function buildPlan(opts: {
  venues: Venue[]; mood: Mood; origin: Coords; tastes: string[]; stylesOf: (v: Venue) => string[];
  avoid?: Set<string>; random?: () => number; now?: Date;
}): Stop[] {
  const { venues, origin, tastes, stylesOf, avoid = new Set<string>(), random = Math.random, now = new Date() } = opts;
  const moods = Object.keys(SLOTS) as Exclude<Mood, 'sorpresa'>[];
  const mood = opts.mood === 'sorpresa' ? moods[Math.floor(random() * moods.length)] : opts.mood;
  const night = new Date(now);
  if (now.getHours() < 6) night.setDate(night.getDate() - 1); // de madrugada sigue siendo "esta noche"

  const stops: Stop[] = [];
  const used = new Set<string>();
  let here = origin;
  for (const slot of SLOTS[mood]) {
    const when = new Date(night);
    if (slot.hour < 12) when.setDate(when.getDate() + 1);
    when.setHours(slot.hour, slot.minute, 0, 0);
    let best: { v: Venue; score: number; km: number } | null = null;
    for (const v of venues) {
      if (used.has(v.id)) continue;
      const styles = stylesOf(v);
      const fit = slot.fits(v, styles);
      if (fit <= 0) continue;
      const km = distanceKm(here.latitude, here.longitude, v.latitude, v.longitude);
      const open = isOpenAt(v.hours, when);
      const score =
        fit + has(styles, tastes) * 1.5 + (open === true ? 1.5 : open === false ? -6 : 0) - km * 1.8 - (avoid.has(v.id) ? 4 : 0) + random() * 2;
      if (!best || score > best.score) best = { v, score, km };
    }
    if (!best) continue;
    used.add(best.v.id);
    here = best.v;
    stops.push({
      venue: best.v,
      title: slot.title,
      time: `${String(slot.hour).padStart(2, '0')}:${String(slot.minute).padStart(2, '0')}`,
      walkMin: Math.max(1, Math.round(((best.km * 1.25) / 4.5) * 60)),
    });
  }
  return stops;
}
