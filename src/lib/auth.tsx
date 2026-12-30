import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

const GUEST_KEY = 'plusnight.guest';

// guest: la persona eligió mirar la app sin cuenta.
type Ctx = { session: Session | null; guest: boolean; ready: boolean; setGuest: (on: boolean) => void };

const AuthContext = createContext<Ctx>({ session: null, guest: false, ready: false, setGuest: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [guest, setGuestState] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [guestReady, setGuestReady] = useState(false);

  const setGuest = (on: boolean) => {
    setGuestState(on);
    (on ? AsyncStorage.setItem(GUEST_KEY, '1') : AsyncStorage.removeItem(GUEST_KEY)).catch(() => {});
  };

  useEffect(() => {
    AsyncStorage.getItem(GUEST_KEY)
      .then((v) => setGuestState(v === '1'))
      .catch(() => {})
      .finally(() => setGuestReady(true));
    // El primer aviso llega con la sesión guardada en el móvil (o sin ella).
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setSessionReady(true);
      // Al cerrar sesión se vuelve a la pantalla de entrada; al entrar deja de ser invitado.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setGuest(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const ready = sessionReady && guestReady;
  const value = useMemo(() => ({ session, guest, ready, setGuest }), [session, guest, ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
