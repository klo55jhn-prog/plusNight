import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import { supabase } from './supabase';

// Sin cuenta, el perfil vive en el móvil. Con cuenta, se guarda también en los datos privados del usuario.
// Los demás miembros de tus grupos solo ven el nombre y el avatar (tabla "profiles").
export type Profile = {
  name: string;
  avatar: string;
  city: string;
  birthDate: string;
  bio: string;
  music: string[];
  drinks: string[];
  vibes: string[];
  places: string[];
};

export const AVATARS = ['🌙', '🪩', '🎧', '🎸', '🍸', '🍻', '💃', '🕺', '🦄', '👑', '🔥', '⚡', '🐺', '🦇', '👽', '🌈'];

export const EMPTY_PROFILE: Profile = {
  name: '', avatar: '🌙', city: '', birthDate: '', bio: '', music: [], drinks: [], vibes: [], places: [],
};

const GUEST_KEY = 'plusnight.profile';

// cloudError indica que se guardó en el móvil pero no en la cuenta.
type Ctx = { profile: Profile; loaded: boolean; save: (p: Profile) => Promise<{ cloudError: boolean }> };

const ProfileContext = createContext<Ctx | null>(null);

const publish = (id: string, p: Profile) =>
  supabase.from('profiles').upsert({ id, name: p.name.trim().slice(0, 60), avatar: p.avatar, updated_at: new Date().toISOString() });

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const userId = session?.user.id ?? null;
  const [state, setState] = useState<{ owner: string | null; profile: Profile } | null>(null);
  const loaded = ready && state !== null && state.owner === userId;

  // Carga el perfil de quien esté dentro. Cada cuenta tiene su propia copia en el móvil.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const show = (p: Partial<Profile> | null) => {
      if (!cancelled) setState({ owner: userId, profile: { ...EMPTY_PROFILE, ...p } });
    };
    (async () => {
      let stored: Partial<Profile> | null = null;
      try {
        const local = await AsyncStorage.getItem(userId ? `${GUEST_KEY}.${userId}` : GUEST_KEY);
        stored = local ? JSON.parse(local) : null;
      } catch {
        // Datos ilegibles: se empieza de cero.
      }
      // Lo del móvil se enseña ya; la copia de la cuenta llega después.
      if (stored || !userId) show(stored);
      if (!userId) return;
      try {
        const { data } = await supabase.auth.getUser();
        if (cancelled) return;
        const cloud = (data.user ?? session?.user)?.user_metadata?.profile as Partial<Profile> | undefined;
        if (cloud) stored = cloud;
        // Cuenta recién creada: aprovecha lo que ya habías rellenado sin cuenta.
        const guest = await AsyncStorage.getItem(GUEST_KEY);
        if (guest && !cloud?.music) {
          const g = JSON.parse(guest) as Partial<Profile>;
          stored = { ...EMPTY_PROFILE, ...g, name: stored?.name || g.name || '' };
          await AsyncStorage.removeItem(GUEST_KEY);
          await supabase.auth.updateUser({ data: { profile: stored } });
        }
        const full = { ...EMPTY_PROFILE, ...stored };
        await AsyncStorage.setItem(`${GUEST_KEY}.${userId}`, JSON.stringify(full));
        await publish(userId, full);
      } catch {
        // Sin conexión: se usa lo que haya.
      }
      show(stored);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, userId]);

  const value = useMemo<Ctx>(
    () => ({
      profile: loaded ? state!.profile : EMPTY_PROFILE,
      loaded,
      save: async (p) => {
        await AsyncStorage.setItem(userId ? `${GUEST_KEY}.${userId}` : GUEST_KEY, JSON.stringify(p));
        setState({ owner: userId, profile: p });
        if (!userId) return { cloudError: false };
        const { error } = await supabase.auth.updateUser({ data: { profile: p } });
        const pub = await publish(userId, p);
        // Si la tabla aún no existe, el perfil está a salvo igualmente en la cuenta.
        return { cloudError: !!error || (!!pub.error && pub.error.code !== 'PGRST205') };
      },
    }),
    [state, loaded, userId],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile debe usarse dentro de ProfileProvider');
  return ctx;
}
