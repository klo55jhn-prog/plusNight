import { useCallback, useEffect, useState } from 'react';
import type { Venue } from '../data/types';
import type { Area } from './area';
import { venuesNear } from './places';
import { loadTags } from './tags';

/** Locales de una zona, con estados de carga y error. */
export function useVenues(area: Area | null) {
  const [state, setState] = useState<{ venues: Venue[]; loading: boolean; error: boolean }>({ venues: [], loading: false, error: false });
  const [attempt, setAttempt] = useState(0);
  const lat = area?.latitude;
  const lon = area?.longitude;

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: false }));
    venuesNear({ latitude: lat, longitude: lon }, ctrl.signal)
      .then((venues) => {
        if (ctrl.signal.aborted) return;
        setState({ venues, loading: false, error: false });
        loadTags(venues);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setState({ venues: [], loading: false, error: true });
      });
    return () => ctrl.abort();
  }, [lat, lon, attempt]);

  return { ...state, reload: useCallback(() => setAttempt((n) => n + 1), []) };
}
