import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Venue } from '../data/types';
import { distanceKm, distanceText } from '../lib/geo';
import { isOpenAt } from '../lib/hours';
import type { Coords } from '../lib/location';
import { remember } from '../lib/places';
import { TYPE_INFO } from '../lib/styles';
import { useStyles } from '../lib/tags';
import { C } from '../lib/theme';
import { PressableScale } from './Anim';
import { Icon, Tag } from './ui';

export function openVenue(v: Venue) {
  remember([v]);
  router.push({ pathname: '/venue/[id]', params: { id: v.id } });
}

type Props = { venue: Venue; from?: Coords | null; selected?: boolean; onPress?: () => void; onMap?: () => void; note?: string; compact?: boolean };

export function VenueCard({ venue, from, selected, onPress, onMap, note, compact }: Props) {
  const styles = useStyles()(venue);
  const info = TYPE_INFO[venue.type];
  // En un plan (con nota) la parada es para más tarde: el estado de ahora mismo solo confundiría.
  const open = note ? null : isOpenAt(venue.hours, new Date());
  const km = from ? distanceKm(from.latitude, from.longitude, venue.latitude, venue.longitude) : null;
  const where = [venue.address, venue.city].filter(Boolean).join(', ');
  return (
    <PressableScale onPress={onPress ?? (() => openVenue(venue))} label={venue.name} style={[s.card, selected && { borderColor: info.color, backgroundColor: C.cardOn }]}>
      <View style={[s.icon, { backgroundColor: info.color + '26' }]}>
        <Text style={{ fontSize: 22 }}>{info.emoji}</Text>
      </View>
      <View style={s.body}>
        {note ? <Text style={[s.note, { color: info.color }]}>{note}</Text> : null}
        <View style={s.row}>
          <Text style={s.name} numberOfLines={2}>{venue.name}</Text>
          {km !== null ? <Text style={s.distance}>{distanceText(km)}</Text> : null}
        </View>
        <Text style={s.meta} numberOfLines={1}>
          <Text style={{ color: info.color, fontWeight: '700' }}>{info.label}</Text>
          {open !== null ? <Text style={{ color: open ? '#4ADE80' : C.muted }}>{open ? '  ·  Abierto' : '  ·  Cerrado ahora'}</Text> : null}
          {where ? `  ·  ${where}` : ''}
        </Text>
        {styles.length && !compact ? (
          <View style={s.tags}>{styles.slice(0, 4).map((t) => <Tag key={t} label={t} />)}</View>
        ) : null}
      </View>
      {onMap ? (
        <Pressable onPress={onMap} hitSlop={10} accessibilityLabel={`Ver ${venue.name} en el mapa`} style={s.pin}>
          <Icon name="location" size={20} color={selected ? info.color : C.muted} />
        </Pressable>
      ) : null}
    </PressableScale>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 12, backgroundColor: C.card, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 12, marginBottom: 10 },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0 },
  note: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { color: C.text, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  distance: { color: C.pink, fontWeight: '700', fontSize: 13 },
  meta: { color: C.muted, marginTop: 3, fontSize: 13 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  pin: { alignSelf: 'center', padding: 4 },
});
