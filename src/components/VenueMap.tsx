import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { Venue } from '../data/types';
import type { Coords } from '../lib/location';
import { TYPE_INFO } from '../lib/styles';
import { C } from '../lib/theme';

const SPAIN = { latitude: 40.2, longitude: -3.5, latitudeDelta: 11, longitudeDelta: 11 };

// Estilo oscuro para Android (Google Maps). En iOS basta con userInterfaceStyle="dark".
const DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#140c24' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a89bc2' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b0616' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a1d45' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#07030f' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
];

export type MapProps = {
  venues: Venue[];
  /** Punto en el que se centra el mapa cuando no hay un local elegido. */
  center: Coords | null;
  showsUser?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Numera los locales, los une con una línea y los encuadra todos. */
  route?: boolean;
  onMoved?: (center: Coords) => void;
  padding?: { top: number; bottom: number };
};

const Pin = memo(function Pin({ venue, on, number, onSelect }: { venue: Venue; on: boolean; number?: number; onSelect?: (id: string) => void }) {
  const { color, emoji } = TYPE_INFO[venue.type];
  // Redibujar marcadores es caro: solo se hace un momento cuando cambian.
  const [draw, setDraw] = useState(true);
  useEffect(() => {
    setDraw(true);
    const t = setTimeout(() => setDraw(false), 700);
    return () => clearTimeout(t);
  }, [on, number]);
  const big = on || number !== undefined;
  return (
    <Marker
      coordinate={{ latitude: venue.latitude, longitude: venue.longitude }}
      onPress={() => onSelect?.(venue.id)} zIndex={big ? 10 : 1} tracksViewChanges={draw} anchor={{ x: 0.5, y: 0.5 }}
    >
      <View style={s.marker}>
        <View style={[s.dot, { borderColor: color }, big && { backgroundColor: color, width: 38, height: 38, borderRadius: 19 }]}>
          <Text style={big ? s.big : s.small}>{number ?? emoji}</Text>
        </View>
        {big ? <Text style={[s.name, { borderColor: color }]} numberOfLines={1}>{venue.name}</Text> : null}
      </View>
    </Marker>
  );
});

export function VenueMap({ venues, center, showsUser, selectedId, onSelect, route, onMoved, padding = { top: 90, bottom: 40 } }: MapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const selected = venues.find((v) => v.id === selectedId);
  const routeKey = route ? venues.map((v) => v.id).join() : '';

  useEffect(() => {
    if (!ready || route) return;
    const target = selected ?? center;
    if (!target) return;
    const delta = selected ? 0.008 : 0.022;
    map.current?.animateToRegion({ latitude: target.latitude, longitude: target.longitude, latitudeDelta: delta, longitudeDelta: delta }, 600);
  }, [ready, route, selected?.id, center?.latitude, center?.longitude]);

  useEffect(() => {
    if (!ready || !route || !venues.length) return;
    map.current?.fitToCoordinates(
      venues.map(({ latitude, longitude }) => ({ latitude, longitude })),
      { edgePadding: { top: padding.top, bottom: padding.bottom, left: 60, right: 60 }, animated: true },
    );
  }, [ready, routeKey]);

  return (
    <MapView
      ref={map} style={StyleSheet.absoluteFill} userInterfaceStyle="dark" customMapStyle={DARK_STYLE} maxZoomLevel={18}
      initialRegion={center ? { latitude: center.latitude, longitude: center.longitude, latitudeDelta: 0.022, longitudeDelta: 0.022 } : SPAIN}
      showsUserLocation={showsUser} showsPointsOfInterests={false} toolbarEnabled={false} onMapReady={() => setReady(true)}
      onRegionChangeComplete={(r, details) => {
        // iOS no siempre dice si el movimiento es del dedo; en la duda se avisa igual.
        if (details?.isGesture !== false) onMoved?.({ latitude: r.latitude, longitude: r.longitude });
      }}
    >
      {route && venues.length > 1 ? (
        <Polyline coordinates={venues.map(({ latitude, longitude }) => ({ latitude, longitude }))} strokeColor={C.pink} strokeWidth={3} lineDashPattern={[8, 8]} />
      ) : null}
      {venues.map((v, i) => (
        <Pin key={v.id} venue={v} on={v.id === selectedId} number={route ? i + 1 : undefined} onSelect={onSelect} />
      ))}
    </MapView>
  );
}

const s = StyleSheet.create({
  marker: { alignItems: 'center', maxWidth: 170 },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, backgroundColor: 'rgba(11,6,22,0.95)', alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 12 },
  big: { fontSize: 17, fontWeight: '900', color: '#1B0520' },
  name: { color: C.text, fontSize: 12, fontWeight: '800', backgroundColor: 'rgba(11,6,22,0.95)', overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9, borderWidth: 1, marginTop: 3 },
});
