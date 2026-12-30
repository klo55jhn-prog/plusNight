import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Appear, PressableScale } from '../components/Anim';
import { Logo } from '../components/Logo';
import { ShareToGroup } from '../components/ShareToGroup';
import { Button, Icon, Night, Notice, RoundButton } from '../components/ui';
import { VenueCard } from '../components/VenueCard';
import { VenueMap } from '../components/VenueMap';
import { useArea } from '../lib/area';
import { buildPlan, type Mood, type Stop } from '../lib/plan';
import { useProfile } from '../lib/profile';
import { useStyles } from '../lib/tags';
import { C } from '../lib/theme';
import { useVenues } from '../lib/useVenues';

const MOODS: { key: Mood; emoji: string; label: string; hint: string; color: string }[] = [
  { key: 'bailar', emoji: '🪩', label: 'Bailar hasta tarde', hint: 'Copas y acabar en la pista', color: '#FF3DCB' },
  { key: 'directo', emoji: '🎷', label: 'Música en directo', hint: 'Salas, conciertos y sesiones', color: '#FFD60A' },
  { key: 'tranquilo', emoji: '🍻', label: 'Algo tranquilo', hint: 'Buena charla y sin prisa', color: '#22D3EE' },
  { key: 'sorpresa', emoji: '🎲', label: 'Sorpréndeme', hint: 'Deja que +Night decida', color: '#A98BFF' },
];

export default function PlanScreen() {
  const insets = useSafeAreaInsets();
  const { area, status, locate } = useArea();
  const { venues, loading, error, reload } = useVenues(area);
  const { profile } = useProfile();
  const stylesOf = useStyles();
  const [mood, setMood] = useState<Mood | null>(null);
  const [stops, setStops] = useState<Stop[] | null>(null);
  const [sharing, setSharing] = useState(false);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!area) locate();
  }, []);

  const make = (m: Mood) => {
    const next = buildPlan({ venues, mood: m, origin: area!, tastes: [...profile.music, ...profile.vibes], stylesOf, avoid: seen.current });
    next.forEach((x) => seen.current.add(x.venue.id));
    setStops(next);
  };

  // Un respiro para que se vea la animación mientras se monta el plan.
  const canPlan = !!mood && !!area && !loading && !error && !stops;
  useEffect(() => {
    if (!canPlan) return;
    const t = setTimeout(() => make(mood!), 900);
    return () => clearTimeout(t);
  }, [canPlan, venues]);

  const chosen = MOODS.find((m) => m.key === mood);
  const planVenues = useMemo(() => (stops ?? []).map((x) => x.venue), [stops]);
  const text = stops ? `Plan para esta noche ${chosen?.emoji ?? ''}\n` + stops.map((x, i) => `${i + 1}. ${x.time} · ${x.venue.name}`).join('\n') : '';
  const back = () => {
    if (!mood) return router.back();
    setMood(null);
    setStops(null);
  };

  if (!mood) {
    return (
      <Night>
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 6, paddingBottom: insets.bottom + 20 }}>
          <RoundButton icon="chevron-back" label="Volver" onPress={back} />
          <Appear style={{ alignItems: 'center' }}><Logo size={96} /></Appear>
          <Appear delay={90}><Text style={s.question}>¿Qué te apetece esta noche?</Text></Appear>
          {MOODS.map((m, i) => (
            <Appear key={m.key} delay={200 + i * 110}>
              <PressableScale style={[s.option, { borderColor: m.color }]} label={m.label} onPress={() => setMood(m.key)}>
                <Text style={{ fontSize: 32 }}>{m.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.title}>{m.label}</Text>
                  <Text style={s.hint}>{m.hint}</Text>
                </View>
                <Icon name="chevron-forward" color={m.color} />
              </PressableScale>
            </Appear>
          ))}
        </ScrollView>
      </Night>
    );
  }

  if (!stops || !stops.length) {
    return (
      <Night>
        <View style={{ padding: 20, paddingTop: insets.top + 6, flex: 1 }}>
          <RoundButton icon="chevron-back" label="Volver" onPress={back} />
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            {!stops ? <Logo size={130} /> : null}
            {!area && status === 'denied' ? (
              <Notice title="¿Por dónde sales hoy?" text="Sin tu ubicación no sé qué tienes cerca. Elige una ciudad en Buscar y vuelve." action="Elegir ciudad" onAction={() => { router.back(); router.navigate({ pathname: '/search', params: { focus: String(Date.now()) } }); }} />
            ) : error ? (
              <Notice emoji="📡" title="No he podido cargar los sitios" text="Revisa tu conexión." action="Reintentar" onAction={reload} />
            ) : stops ? (
              <Notice emoji="🌵" title="Por aquí no hay sitios para este plan" text="Prueba con otra cosa o busca otra ciudad." action="Cambiar de idea" onAction={back} />
            ) : (
              <Text style={s.loading}>Montando tu noche…</Text>
            )}
          </View>
        </View>
      </Night>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ height: '38%' }}>
        <VenueMap venues={planVenues} center={area} showsUser route padding={{ top: insets.top + 70, bottom: 60 }} />
        <RoundButton icon="chevron-back" label="Volver" onPress={back} style={{ position: 'absolute', left: 14, top: insets.top + 6 }} />
      </View>
      <ScrollView style={s.sheet} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 24 }}>
        <Text style={s.planTitle}>{chosen?.emoji} Tu plan de esta noche</Text>
        <Text style={s.planSub}>{stops.length} {stops.length === 1 ? 'parada' : 'paradas'} · {area?.label}. Las horas son orientativas.</Text>
        {stops.map((x, i) => (
          <Appear key={x.venue.id} delay={i * 140}>
            <Text style={s.walk}>
              <Icon name="walk" size={14} color={C.muted} /> {i === 0 ? 'Desde aquí, ' : ''}{x.walkMin} min andando
            </Text>
            <VenueCard venue={x.venue} note={`${i + 1} · ${x.time} · ${x.title}`} />
          </Appear>
        ))}
        <Button label="Mandar a un grupo" icon="people" onPress={() => setSharing(true)} style={{ marginTop: 10 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Button label="Otro plan" icon="shuffle" kind="line" onPress={() => make(mood)} style={{ flex: 1 }} />
          <Button label="Compartir" icon="share-outline" kind="line" onPress={() => Share.share({ message: text }).catch(() => {})} style={{ flex: 1 }} />
        </View>
        <Pressable onPress={back}><Text style={s.change}>Cambiar lo que me apetece</Text></Pressable>
      </ScrollView>
      <ShareToGroup visible={sharing} onClose={() => setSharing(false)} venues={planVenues} text={text} />
    </View>
  );
}

const s = StyleSheet.create({
  question: { color: C.text, fontSize: 30, fontWeight: '900', textAlign: 'center', marginBottom: 20 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: 'rgba(26,16,41,0.88)', borderWidth: 1.5, borderRadius: 22, padding: 17, marginBottom: 13 },
  title: { color: C.text, fontSize: 18, fontWeight: '800' },
  hint: { color: C.muted, marginTop: 3 },
  loading: { color: C.text, fontSize: 22, fontWeight: '900', marginTop: 10 },
  sheet: { flex: 1, marginTop: -22, backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  planTitle: { color: C.text, fontSize: 24, fontWeight: '900' },
  planSub: { color: C.muted, marginTop: 4, marginBottom: 6 },
  walk: { color: C.muted, fontSize: 13, marginVertical: 6, marginLeft: 6 },
  change: { color: C.pink, fontWeight: '700', textAlign: 'center', padding: 18 },
});
