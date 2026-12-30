import { useCallback, useSyncExternalStore } from 'react';
import type { Venue } from '../data/types';
import { supabase } from './supabase';

// Estilos votados por la gente de +Night. Se suman a los que salen de los datos públicos.
let votes: Record<string, { tag: string; votes: number }[]> = {};
const asked = new Set<string>();
const listeners = new Set<() => void>();

export async function loadTags(venues: Venue[], force = false) {
  const ids = venues.map((v) => v.id).filter((id) => force || !asked.has(id)).slice(0, 600);
  if (!ids.length) return;
  ids.forEach((id) => asked.add(id));
  const { data, error } = await supabase.rpc('venue_tag_counts', { ids });
  if (error) {
    ids.forEach((id) => asked.delete(id));
    return;
  }
  const next = { ...votes };
  if (force) ids.forEach((id) => delete next[id]);
  const fresh: typeof votes = {};
  for (const r of data as { venue_id: string; tag: string; votes: number }[]) (fresh[r.venue_id] ??= []).push({ tag: r.tag, votes: r.votes });
  votes = { ...next, ...fresh };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Devuelve una función con los estilos de un local: primero los más votados, luego los deducidos. */
export function useStyles() {
  const snapshot = useSyncExternalStore(subscribe, () => votes, () => votes);
  return useCallback(
    (v: Venue) => [...new Set([...(snapshot[v.id] ?? []).map((t) => t.tag), ...v.styles])],
    [snapshot],
  );
}
