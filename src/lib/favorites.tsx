import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Venue } from '../data/types';
import { useAuth } from './auth';
import { remember } from './places';
import { supabase } from './supabase';

const KEY = 'plusnight.favorites.v2';

// Favoritos: siempre en el móvil y, si hay cuenta, también en ella.
type Ctx = { venues: Venue[]; toggle: (v: Venue) => void; has: (id: string) => boolean };

const FavoritesContext = createContext<Ctx | null>(null);

const read = async (key: string): Promise<Venue[]> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
  } catch {
    return [];
  }
};

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const key = userId ? `${KEY}.${userId}` : KEY;
  const [venues, setVenues] = useState<Venue[]>([]);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setVenues([]);
    (async () => {
      const local = await read(key);
      if (cancelled) return;
      remember(local);
      setVenues(local);
      if (!userId) return;
      // Lo guardado como invitado pasa a la cuenta.
      const guest = await read(KEY);
      if (guest.length) {
        const { error } = await supabase
          .from('favorites')
          .upsert(guest.map((v) => ({ user_id: userId, venue_id: v.id, venue: v })), { onConflict: 'user_id,venue_id' });
        if (!error) await AsyncStorage.removeItem(KEY);
      }
      const { data, error } = await supabase.from('favorites').select('venue').order('created_at', { ascending: false });
      if (cancelled || error) return;
      const cloud = data.map((r) => r.venue as Venue);
      remember(cloud);
      setVenues(cloud);
      AsyncStorage.setItem(key, JSON.stringify(cloud)).catch(() => {});
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, userId, key]);

  const value = useMemo<Ctx>(() => {
    const has = (id: string) => venues.some((v) => v.id === id);
    return {
      venues,
      has,
      toggle: (venue) => {
        const removing = has(venue.id);
        const next = removing ? venues.filter((v) => v.id !== venue.id) : [venue, ...venues];
        setVenues(next);
        AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        if (!userId) return;
        const table = supabase.from('favorites');
        (removing
          ? table.delete().eq('venue_id', venue.id)
          : table.upsert({ user_id: userId, venue_id: venue.id, venue }, { onConflict: 'user_id,venue_id' })
        ).then(() => {});
      },
    };
  }, [venues, key, userId]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites debe usarse dentro de FavoritesProvider');
  return ctx;
}
