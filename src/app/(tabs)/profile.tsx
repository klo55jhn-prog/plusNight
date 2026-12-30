import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../../components/Anim';
import { Button, Icon, Night, Section, Tag } from '../../components/ui';
import { VenueCard } from '../../components/VenueCard';
import { useAuth } from '../../lib/auth';
import { useFavorites } from '../../lib/favorites';
import { useProfile } from '../../lib/profile';
import { C } from '../../lib/theme';

function Tastes({ title, emoji, items, color }: { title: string; emoji: string; items: string[]; color: string }) {
  let body: ReactNode = <Text style={s.muted}>Sin elegir todavía</Text>;
  if (items.length) body = <View style={s.tags}>{items.map((t) => <Tag key={t} label={t} color={color} />)}</View>;
  return (
    <View style={s.taste}>
      <Text style={s.tasteTitle}>{emoji}  {title}</Text>
      {body}
    </View>
  );
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { profile } = useProfile();
  const { venues } = useFavorites();
  const tastes = profile.music.length + profile.drinks.length + profile.vibes.length;
  const edit = () => router.push('/edit-profile');

  return (
    <Night>
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, paddingBottom: 30 }}>
        <View style={s.hero}>
          <PressableScale onPress={edit} label="Cambiar avatar" style={s.avatar}><Text style={{ fontSize: 52 }}>{profile.avatar}</Text></PressableScale>
          <Text style={s.name}>{profile.name || 'Tu perfil'}</Text>
          {profile.city ? <Text style={s.city}><Icon name="location" size={14} color={C.pink} /> {profile.city}</Text> : null}
          {profile.bio ? <Text style={s.bio}>{profile.bio}</Text> : null}
          <View style={s.stats}>
            <View style={s.stat}><Text style={s.number}>{venues.length}</Text><Text style={s.muted}>guardados</Text></View>
            <View style={s.line} />
            <View style={s.stat}><Text style={s.number}>{tastes}</Text><Text style={s.muted}>gustos</Text></View>
            <View style={s.line} />
            <View style={s.stat}><Text style={s.number}>{profile.places.length}</Text><Text style={s.muted}>de siempre</Text></View>
          </View>
          <Button label={profile.name ? 'Editar perfil' : 'Completar mi perfil'} icon="create-outline" onPress={edit} style={{ alignSelf: 'stretch' }} />
        </View>

        <PressableScale onPress={() => router.push('/account')} label="Tu cuenta" style={s.account}>
          <Icon name={session ? 'shield-checkmark' : 'person-add'} color="#A98BFF" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.accountTitle}>{session ? 'Correo y contraseña' : 'Entrar o crear cuenta'}</Text>
            <Text style={s.muted} numberOfLines={1}>{session ? session.user.email : 'Para tener grupos y no perder tu perfil'}</Text>
          </View>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </PressableScale>

        <Section>Lo tuyo</Section>
        <Tastes title="Música" emoji="🎧" items={profile.music} color="#FF3DCB" />
        <Tastes title="Para beber" emoji="🍸" items={profile.drinks} color="#FF9F1C" />
        <Tastes title="Ambiente" emoji="✨" items={profile.vibes} color="#22D3EE" />
        <Tastes title="Tus sitios de siempre" emoji="📍" items={profile.places} color="#8B5CFF" />

        <Section>Guardados con ♥</Section>
        {venues.length ? venues.map((v) => <VenueCard key={v.id} venue={v} />) : (
          <Text style={s.muted}>Guarda un sitio desde su ficha y lo tendrás aquí a mano.</Text>
        )}
      </ScrollView>
    </Night>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', backgroundColor: 'rgba(26,16,41,0.88)', borderRadius: 28, borderWidth: 1, borderColor: C.border, padding: 20 },
  avatar: { width: 108, height: 108, borderRadius: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cardOn, borderWidth: 3, borderColor: C.pink, boxShadow: '0 0 24px rgba(255,61,203,0.45)' },
  name: { color: C.text, fontSize: 28, fontWeight: '900', marginTop: 12, textAlign: 'center' },
  city: { color: C.text, fontWeight: '600', marginTop: 4 },
  bio: { color: C.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  stats: { flexDirection: 'row', alignItems: 'center', marginVertical: 18, alignSelf: 'stretch' },
  stat: { flex: 1, alignItems: 'center' },
  line: { width: 1, height: 30, backgroundColor: C.border },
  number: { color: C.text, fontSize: 22, fontWeight: '900' },
  muted: { color: C.muted },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 16, borderRadius: 20, backgroundColor: 'rgba(26,16,41,0.88)', borderWidth: 1, borderColor: C.border },
  accountTitle: { color: C.text, fontWeight: '800', fontSize: 16, marginBottom: 2 },
  taste: { padding: 16, borderRadius: 20, backgroundColor: 'rgba(26,16,41,0.88)', borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  tasteTitle: { color: C.text, fontWeight: '800', marginBottom: 9 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
});
