import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import type { Venue } from '../data/types';
import { useArea } from '../lib/area';
import { useFavorites } from '../lib/favorites';
import { searchByName } from '../lib/places';
import { Field } from './Field';
import { Sheet } from './Sheet';
import { Notice } from './ui';
import { VenueCard } from './VenueCard';

/** Busca un sitio (o elige un favorito) para mandarlo al chat. */
export function VenuePicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (v: Venue) => void }) {
  const { venues: favorites } = useFavorites();
  const { area } = useArea();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<{ found: Venue[]; busy: boolean; error: boolean }>({ found: [], busy: false, error: false });
  const searching = query.trim().length >= 3;

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);
  useEffect(() => {
    if (!searching) return;
    const ctrl = new AbortController();
    setState({ found: [], busy: true, error: false });
    const t = setTimeout(() => {
      searchByName(query, area, ctrl.signal)
        .then((found) => setState({ found, busy: false, error: false }))
        .catch(() => !ctrl.signal.aborted && setState({ found: [], busy: false, error: true }));
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, searching]);

  const list = searching ? state.found : favorites;
  return (
    <Sheet visible={visible} title="Enviar un sitio" onClose={onClose}>
      <Field value={query} onChangeText={setQuery} placeholder="Busca un bar, pub o discoteca" autoCorrect={false} clearButtonMode="while-editing" />
      <View style={{ height: 12 }} />
      <FlatList
        style={{ height: 380 }} data={list} keyExtractor={(v) => v.id} keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <VenueCard venue={item} from={area} compact onPress={() => onPick(item)} />}
        ListEmptyComponent={
          searching ? (
            state.busy ? <Notice loading title="Buscando…" /> : <Notice emoji={state.error ? '📡' : '🤷'} title={state.error ? 'No hay conexión con el buscador' : 'No encuentro ese sitio'} />
          ) : (
            <Notice emoji="💜" title="Escribe un nombre" text="Tus favoritos también saldrán aquí para mandarlos de un toque." />
          )
        }
      />
    </Sheet>
  );
}
