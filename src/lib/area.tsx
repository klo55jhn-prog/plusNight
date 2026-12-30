import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { getUserCoords, type Coords } from './location';

export type Area = Coords & { label: string };
type Status = 'idle' | 'asking' | 'ready' | 'denied';

// Zona en la que se busca: la posición del usuario o una ciudad elegida a mano.
type Ctx = { user: Coords | null; area: Area | null; status: Status; locate: (force?: boolean) => Promise<void>; setArea: (a: Area) => void };

const AreaContext = createContext<Ctx | null>(null);

export function AreaProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Coords | null>(null);
  const [area, setAreaState] = useState<Area | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const chosen = useRef(false); // true si el usuario eligió otra zona
  const busy = useRef(false);

  const locate = useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true;
    if (force) chosen.current = false;
    setStatus('asking');
    const coords = await getUserCoords();
    setUser(coords);
    setStatus(coords ? 'ready' : 'denied');
    if (coords && !chosen.current) {
      setAreaState({ ...coords, label: 'Cerca de ti' });
      Location.reverseGeocodeAsync(coords)
        .then(([place]) => {
          const label = place?.city ?? place?.subregion;
          if (label && !chosen.current) setAreaState((a) => (a ? { ...a, label } : a));
        })
        .catch(() => {});
    }
    busy.current = false;
  }, []);

  const setArea = useCallback((a: Area) => {
    chosen.current = true;
    setAreaState(a);
  }, []);

  const value = useMemo(() => ({ user, area, status, locate, setArea }), [user, area, status, locate, setArea]);
  return <AreaContext.Provider value={value}>{children}</AreaContext.Provider>;
}

export function useArea() {
  const ctx = useContext(AreaContext);
  if (!ctx) throw new Error('useArea debe usarse dentro de AreaProvider');
  return ctx;
}
