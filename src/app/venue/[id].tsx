import { useEffect, useState } from 'react';
import { Linking, Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chips, toggled, toOptions } from '../../components/Chips';
import { ShareToGroup } from '../../components/ShareToGroup';
import { Button, Notice, Section, Tag } from '../../components/ui';
import { VenueMap } from '../../components/VenueMap';
import type { Venue } from '../../data/types';
import { useAuth } from '../../lib/auth';
import { useFavorites } from '../../lib/favorites';
import { hoursText, isOpenAt } from '../../lib/hours';
import { recall, venueById } from '../../lib/places';
import { MUSIC, TYPE_INFO, VIBES } from '../../lib/styles';
import { errorText, supabase } from '../../lib/supabase';
import { loadTags, useStyles } from '../../lib/tags';
import { C } from '../../lib/theme';

const open = (url: string) => Linking.openURL(url).catch(() => {});

export default function VenueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [venue, setVenue] = useState<Venue | null>(() => recall(id));
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>(venue && !venue.partial ? 'ok' : 'loading');
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const { has, toggle } = useFavorites();
  const { session } = useAuth();
  const stylesOf = useStyles();

  // Completa horario, web y teléfono si el local viene del buscador rápido.
  useEffect(() => {
    if (venue && !venue.partial) {
      loadTags([venue]);
      return;
    }
    const ctrl = new AbortController();
    setStatus('loading');
    venueById(id, ctrl.signal)
      .then((v) => {
        if (ctrl.signal.aborted) return;
        if (v) setVenue({ ...v, address: v.address || venue?.address || '', city: v.city || venue?.city || '' });
        setStatus(v ? 'ok' : 'error');
      })
      .catch(() => !ctrl.signal.aborted && setStatus('error'));
    if (venue) loadTags([venue]);
    return () => ctrl.abort();
  }, [id, attempt]);

  if (!venue) {
    return status === 'loading' ? (
      <Notice loading title="Abriendo la ficha…" />
    ) : (
      <Notice emoji="📡" title="No he podido abrir este sitio" action="Reintentar" onAction={() => setAttempt((n) => n + 1)} />
    );
  }

  const info = TYPE_INFO[venue.type];
  const fav = has(venue.id);
  const now = isOpenAt(venue.hours, new Date());
  const where = [venue.address, venue.city].filter(Boolean).join(', ');
  const styles = stylesOf(venue);
  const googleQuery = encodeURIComponent([venue.name, where].filter(Boolean).join(', '));
  const google = `https://www.google.com/maps/search/?api=1&query=${googleQuery}`;
  const directions = Platform.OS === 'ios'
    ? `https://maps.apple.com/?daddr=${venue.latitude},${venue.longitude}&q=${encodeURIComponent(venue.name)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${venue.latitude},${venue.longitude}`;

  return (
    <>
      <Stack.Screen options={{ title: info.label }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        <View style={{ height: 190 }}>
          <VenueMap venues={[venue]} center={venue} selectedId={venue.id} />
        </View>
        <View style={{ padding: 20 }}>
          <Text style={s.name}>{info.emoji} {venue.name}</Text>
          <Text style={s.meta}>{where || 'Dirección no disponible'}</Text>
          {now !== null ? <Text style={[s.open, { color: now ? '#4ADE80' : '#FF9F1C' }]}>{now ? 'Abierto ahora' : 'Cerrado ahora'}</Text> : null}
          <View style={s.tags}>
            {styles.map((t) => <Tag key={t} label={t} color={info.color} />)}
            {!styles.length ? <Text style={s.meta}>Todavía no sabemos su estilo. ¿Lo conoces? Márcalo abajo.</Text> : null}
          </View>

          <View style={s.row}>
            <Button label={fav ? 'Guardado' : 'Guardar'} icon={fav ? 'heart' : 'heart-outline'} kind={fav ? 'main' : 'line'} onPress={() => toggle(venue)} style={{ flex: 1 }} />
            <Button label="Cómo llegar" icon="navigate" kind="line" onPress={() => open(directions)} style={{ flex: 1 }} />
          </View>
          <Button label="Mandar a un grupo" icon="people" onPress={() => setSharing(true)} style={{ marginTop: 10 }} />

          <Section>Horario</Section>
          <Text style={s.text}>{venue.hours ? hoursText(venue.hours) : status === 'loading' ? 'Cargando…' : 'No lo tenemos. Míralo en Google Maps antes de ir.'}</Text>

          <Section>Más información</Section>
          <Button label="Fotos y opiniones en Google Maps" icon="logo-google" kind="line" onPress={() => open(google)} />
          {venue.website ? <Button label="Página web" icon="globe-outline" kind="line" onPress={() => open(venue.website!)} style={{ marginTop: 10 }} /> : null}
          {venue.phone ? <Button label={venue.phone} icon="call-outline" kind="line" onPress={() => open(`tel:${venue.phone!.split(/[;,]/)[0].replace(/[^\d+]/g, '')}`)} style={{ marginTop: 10 }} /> : null}
          <Button label="Compartir fuera de +Night" icon="share-outline" kind="line" onPress={() => Share.share({ message: `${venue.name} (${info.label})\n${google}` }).catch(() => {})} style={{ marginTop: 10 }} />

          <Section>¿Has estado? Di qué estilo tiene</Section>
          {session ? <Vote venue={venue} userId={session.user.id} /> : (
            <Button label="Entra en tu cuenta para votar" icon="person" kind="line" onPress={() => router.push('/account')} />
          )}
          <Text style={s.credit}>Datos: © colaboradores de OpenStreetMap y gente de +Night</Text>
        </View>
      </ScrollView>
      <ShareToGroup visible={sharing} onClose={() => setSharing(false)} venues={[venue]} />
    </>
  );
}

/** Cada persona marca los estilos del local; los más votados salen primero para todos. */
function Vote({ venue, userId }: { venue: Venue; userId: string }) {
  const [mine, setMine] = useState<string[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let on = true;
    supabase.from('venue_tags').select('tag').eq('venue_id', venue.id).then(({ data, error: e }) => {
      if (!on) return;
      if (e) setError(errorText(e));
      setMine(data?.map((r) => r.tag) ?? []);
    });
    return () => {
      on = false;
    };
  }, [venue.id, userId]);

  async function vote(tag: string) {
    if (!mine) return;
    const adding = !mine.includes(tag);
    setMine((m) => toggled(m ?? [], tag));
    setError('');
    const table = supabase.from('venue_tags');
    const { error: e } = adding
      ? await table.upsert({ venue_id: venue.id, tag }, { onConflict: 'venue_id,user_id,tag' })
      : await table.delete().eq('venue_id', venue.id).eq('tag', tag);
    if (e) {
      setMine((m) => (adding ? (m ?? []).filter((x) => x !== tag) : [...(m ?? []), tag]));
      return setError(errorText(e));
    }
    loadTags([venue], true);
  }

  return (
    <View>
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Text style={[s.meta, { marginBottom: 8 }]}>Música</Text>
      <Chips wrap options={toOptions(MUSIC)} selected={mine ?? []} onToggle={vote} />
      <Text style={[s.meta, { marginVertical: 8 }]}>Ambiente</Text>
      <Chips wrap options={toOptions(VIBES)} selected={mine ?? []} onToggle={vote} />
    </View>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 27, fontWeight: '900', color: C.text },
  meta: { color: C.muted, marginTop: 4, fontSize: 15 },
  open: { fontWeight: '800', marginTop: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 18 },
  row: { flexDirection: 'row', gap: 10 },
  text: { color: C.text, fontSize: 16, lineHeight: 24 },
  credit: { color: C.muted, fontSize: 11, textAlign: 'center', marginTop: 26 },
  error: { color: '#FF6B6B', fontWeight: '700', marginBottom: 8 },
});
