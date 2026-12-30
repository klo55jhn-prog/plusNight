import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Linking, FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, toOptions, toggled } from '../../components/Chips';
import { Icon, Notice, RoundButton } from '../../components/ui';
import { VenueCard } from '../../components/VenueCard';
import { VenueMap } from '../../components/VenueMap';
import type { Venue } from '../../data/types';
import { useArea } from '../../lib/area';
import { distanceKm } from '../../lib/geo';
import type { Coords } from '../../lib/location';
import { dedupe, matchesName, searchByName, searchCities, type City } from '../../lib/places';
import { TYPES, TYPE_INFO, norm } from '../../lib/styles';
import { loadTags, useStyles } from '../../lib/tags';
import { C } from '../../lib/theme';
import { useVenues } from '../../lib/useVenues';

const MAX_PINS = 60; // más marcadores hacen ir lento el mapa

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { area, user, status, locate, setArea } = useArea();
  const { venues, loading, error, reload } = useVenues(area);
  const stylesOf = useStyles();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const list = useRef<FlatList<Venue>>(null);

  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [styleFilter, setStyleFilter] = useState<string[]>([]);
  const [selected, setSelected] = useState<Venue | null>(null);
  const [mapCenter, setMapCenter] = useState<Coords | null>(null);
  const [remote, setRemote] = useState<{ q: string; found: Venue[]; cities: City[]; error: boolean } | null>(null);
  const [retry, setRetry] = useState(0);

  const q = query.trim();
  const searching = q.length >= 2;
  const waiting = searching && remote?.q !== q;

  useFocusEffect(useCallback(() => {
    if (status === 'idle') locate();
  }, [status, locate]));

  // Desde "Quiero buscar algo" se entra con el teclado listo.
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [focus]);

  // Busca en todo el mapa cuando dejas de escribir.
  useEffect(() => {
    if (!searching) return setRemote(null);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const [found, cities] = await Promise.allSettled([searchByName(q, area, ctrl.signal), searchCities(q, area, ctrl.signal)]);
      if (ctrl.signal.aborted) return;
      const ok = found.status === 'fulfilled' ? found.value : [];
      loadTags(ok);
      setRemote({ q, found: ok, cities: cities.status === 'fulfilled' ? cities.value : [], error: found.status === 'rejected' });
    }, 450);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, searching, area?.latitude, area?.longitude, retry]);

  const from = user ?? area;
  const results = useMemo(() => {
    const km = (v: Venue) => (area ? distanceKm(area.latitude, area.longitude, v.latitude, v.longitude) : 0);
    let out: Venue[];
    if (searching) {
      // Lo que ya está cargado sale al momento; lo del buscador se añade al llegar.
      const local = venues.filter((v) => matchesName(v, q) || stylesOf(v).some((t) => norm(t).startsWith(norm(q)))).sort((a, b) => km(a) - km(b));
      const byName = (v: Venue) => (norm(v.name).includes(norm(q)) ? 0 : 1);
      out = dedupe([...local, ...(remote?.q === q ? remote.found : [])]).sort((a, b) => byName(a) - byName(b));
    } else {
      out = venues
        .filter((v) => !types.length || types.includes(v.type))
        .filter((v) => !styleFilter.length || styleFilter.some((t) => stylesOf(v).includes(t)))
        .sort((a, b) => km(a) - km(b));
    }
    if (!selected) return out;
    return [selected, ...out.filter((v) => v.id !== selected.id)]; // el elegido, siempre el primero
  }, [searching, q, venues, remote, types, styleFilter, stylesOf, area, selected]);

  // Solo se ofrecen estilos que existen en la zona, del más al menos frecuente.
  const styleOptions = useMemo(() => {
    const count = new Map<string, number>();
    venues.filter((v) => !types.length || types.includes(v.type)).forEach((v) => stylesOf(v).forEach((t) => count.set(t, (count.get(t) ?? 0) + 1)));
    styleFilter.forEach((t) => count.has(t) || count.set(t, 0));
    return toOptions([...count].sort((a, b) => b[1] - a[1]).map(([t]) => t));
  }, [venues, types, stylesOf, styleFilter]);

  function choose(v: Venue) {
    Keyboard.dismiss();
    setSelected(v);
    list.current?.scrollToOffset({ offset: 0, animated: true });
  }

  function goTo(c: City) {
    Keyboard.dismiss();
    setQuery('');
    setSelected(null);
    setStyleFilter([]);
    setMapCenter(null);
    setArea({ latitude: c.latitude, longitude: c.longitude, label: c.name });
  }

  const moved = !!mapCenter && !!area && !selected && !searching && distanceKm(mapCenter.latitude, mapCenter.longitude, area.latitude, area.longitude) > 0.7;
  const cities = searching && remote?.q === q ? remote.cities : [];

  const empty = () => {
    if (searching) {
      if (waiting) return <Notice loading title={`Buscando «${q}»…`} />;
      if (remote?.error) return <Notice emoji="📡" title="El buscador no responde" text="Revisa tu conexión e inténtalo otra vez." action="Reintentar" onAction={() => { setRemote(null); setRetry((n) => n + 1); }} />;
      if (cities.length) return undefined;
      return <Notice emoji="🤷" title={`No encuentro «${q}»`} text="Prueba con menos letras, o busca primero la ciudad en la que está." action="Buscarlo en Google Maps" onAction={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`).catch(() => {})} />;
    }
    if (!area) {
      if (status === 'denied') return <Notice emoji="📍" title="No sé dónde estás" text="Escribe arriba una ciudad, o deja que +Night use tu ubicación en los ajustes del móvil." action="Probar otra vez" onAction={() => locate(true)} />;
      return <Notice loading title="Buscando tu ubicación…" />;
    }
    if (loading) return <Notice loading title="Cargando los sitios de la zona…" />;
    if (error) return <Notice emoji="📡" title="No he podido cargar los sitios" text="El mapa está muy solicitado o no hay conexión." action="Reintentar" onAction={reload} />;
    if (types.length || styleFilter.length) return <Notice emoji="🔍" title="Nada con estos filtros" action="Quitar filtros" onAction={() => { setTypes([]); setStyleFilter([]); }} />;
    return <Notice emoji="🌵" title="Por aquí no hay sitios de noche" text="Mueve el mapa o busca otra ciudad." />;
  };

  return (
    <View style={s.screen}>
      <View style={s.mapBox}>
        <VenueMap
          venues={results.slice(0, MAX_PINS)} center={searching && results[0] ? results[0] : area} showsUser={!!user} selectedId={selected?.id}
          onSelect={(id) => { const v = results.find((x) => x.id === id); if (v) choose(v); }} onMoved={setMapCenter}
        />
        <View style={[s.topBar, { top: insets.top + 6 }]}>
          <View style={s.inputBox}>
            <Icon name="search" size={18} color={C.muted} />
            <TextInput
              ref={input} style={s.input} value={query} placeholder="Nombre del sitio, estilo o ciudad" placeholderTextColor={C.muted}
              keyboardAppearance="dark" autoCorrect={false} returnKeyType="search" accessibilityLabel="Buscar"
              onChangeText={(t) => { setQuery(t); setSelected(null); }}
              onSubmitEditing={() => { if (results[0]) choose(results[0]); }}
            />
            {query ? (
              <Pressable onPress={() => { setQuery(''); setSelected(null); }} hitSlop={10} accessibilityLabel="Borrar búsqueda">
                <Icon name="close-circle" size={20} color={C.muted} />
              </Pressable>
            ) : null}
          </View>
          <RoundButton icon="locate" label="Volver a mi ubicación" onPress={() => { setSelected(null); setMapCenter(null); locate(true); }} />
        </View>
        {moved ? (
          <Pressable style={s.here} onPress={() => { setArea({ ...mapCenter!, label: 'Zona del mapa' }); setMapCenter(null); }}>
            <Icon name="refresh" size={16} color="#1B0520" />
            <Text style={s.hereText}>Buscar en esta zona</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={list} style={s.sheet} data={results} keyExtractor={(v) => v.id} initialNumToRender={8}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={{ marginBottom: 6 }}>
            {searching ? null : (
              <>
                <Chips options={TYPES.map((t) => ({ key: t, label: `${TYPE_INFO[t].emoji} ${TYPE_INFO[t].plural}`, color: TYPE_INFO[t].color }))} selected={types} onToggle={(k) => { setSelected(null); setTypes((l) => toggled(l, k)); }} />
                {styleOptions.length ? <Chips options={styleOptions} selected={styleFilter} onToggle={(k) => { setSelected(null); setStyleFilter((l) => toggled(l, k)); }} /> : null}
              </>
            )}
            {cities.map((c) => (
              <Pressable key={c.id} style={s.city} onPress={() => goTo(c)}>
                <Icon name="business" color={C.pink} />
                <View style={{ flex: 1 }}>
                  <Text style={s.cityName}>Ver sitios en {c.name}</Text>
                  {c.detail ? <Text style={s.cityDetail}>{c.detail}</Text> : null}
                </View>
                <Icon name="chevron-forward" size={18} color={C.muted} />
              </Pressable>
            ))}
            {results.length ? (
              <Text style={s.count}>
                {results.length} {results.length === 1 ? 'sitio' : 'sitios'}
                {searching ? (waiting ? ' · buscando más…' : '') : area ? ` · ${area.label}` : ''}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={empty()}
        ListFooterComponent={results.length ? <Text style={s.credit}>Datos de los locales: © colaboradores de OpenStreetMap</Text> : undefined}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <VenueCard venue={item} from={from} selected={item.id === selected?.id} onMap={() => choose(item)} />
          </View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  mapBox: { height: '42%' },
  topBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputBox: {
    flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 24,
    backgroundColor: 'rgba(11,6,22,0.95)', borderWidth: 1.5, borderColor: C.violet,
  },
  input: { flex: 1, minWidth: 0, height: 46, color: C.text, fontSize: 16 },
  here: { position: 'absolute', bottom: 34, alignSelf: 'center', flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: C.pink, borderRadius: 20, paddingVertical: 9, paddingHorizontal: 16 },
  hereText: { color: '#1B0520', fontWeight: '800' },
  sheet: { flex: 1, marginTop: -22, backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 16, backgroundColor: C.cardOn },
  cityName: { color: C.text, fontWeight: '800', fontSize: 15 },
  cityDetail: { color: C.muted, fontSize: 13, marginTop: 1 },
  count: { color: C.muted, marginTop: 8, marginHorizontal: 16, fontWeight: '600' },
  credit: { color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 8 },
});
