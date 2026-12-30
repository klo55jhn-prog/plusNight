import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Notice, Section } from '../../components/ui';
import { VenueCard } from '../../components/VenueCard';
import type { Venue } from '../../data/types';
import { useAuth } from '../../lib/auth';
import { inviteText, listGroups, listMembers, removeMember, sharedVenues, type Group, type Member } from '../../lib/groups';
import { errorText } from '../../lib/supabase';
import { C } from '../../lib/theme';

export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const me = session?.user.id;
  const [data, setData] = useState<{ group: Group; members: Member[]; venues: Venue[] } | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    Promise.all([listGroups(), listMembers(id), sharedVenues(id)])
      .then(([gs, members, venues]) => {
        const group = gs.find((g) => g.id === id);
        if (group) setData({ group, members, venues });
        else setError('Ya no estás en este grupo.');
      })
      .catch((e) => setError(errorText(e)));
  }, [id]);
  useFocusEffect(load);

  if (!data) return error ? <Notice emoji="📡" title="No he podido abrir el grupo" text={error} action="Reintentar" onAction={load} /> : <Notice loading title="Cargando…" />;
  const { group, members, venues } = data;
  const owner = group.created_by === me;

  const remove = (m: Member) => {
    const self = m.id === me;
    const last = members.length === 1;
    Alert.alert(
      self ? '¿Salir del grupo?' : `¿Sacar a ${m.name || 'esta persona'}?`,
      self && last ? 'Eres la última persona: el grupo y sus mensajes se borrarán.' : self ? 'Dejarás de ver sus mensajes.' : 'Podrá volver a entrar si tiene el código.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: self ? 'Salir' : 'Sacar', style: 'destructive',
          onPress: () => removeMember(id, m.id).then(() => (self ? router.dismissTo('/groups') : load())).catch((e) => setError(errorText(e))),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }}>
      <Stack.Screen options={{ title: 'Grupo' }} />
      <Text style={s.emoji}>{group.emoji}</Text>
      <Text style={s.name}>{group.name}</Text>
      {error ? <Text style={s.error}>{error}</Text> : null}

      <View style={s.invite}>
        <Text style={s.muted}>Código para entrar</Text>
        <Text style={s.code} selectable>{group.invite_code}</Text>
        <Button label="Invitar a gente" icon="share-outline" onPress={() => Share.share({ message: inviteText(group) }).catch(() => {})} style={{ alignSelf: 'stretch' }} />
      </View>

      <Section>{members.length} {members.length === 1 ? 'persona' : 'personas'}</Section>
      {members.map((m) => (
        <View key={m.id} style={s.member}>
          <View style={s.avatar}><Text style={{ fontSize: 21 }}>{m.avatar}</Text></View>
          <Text style={s.memberName} numberOfLines={1}>{m.name || 'Sin nombre'}{m.id === me ? ' (tú)' : ''}</Text>
          {m.id === group.created_by ? <Text style={s.muted}>Admin</Text> : owner ? (
            <Pressable onPress={() => remove(m)} hitSlop={10} accessibilityLabel={`Sacar a ${m.name}`}><Icon name="person-remove" size={19} color={C.muted} /></Pressable>
          ) : null}
        </View>
      ))}

      <Section>Descubrimientos del grupo</Section>
      {venues.length ? venues.map((v) => <VenueCard key={v.id} venue={v} />) : <Text style={s.muted}>Los sitios que os mandéis por el chat se irán guardando aquí.</Text>}

      <Button label="Salir del grupo" icon="exit-outline" kind="danger" onPress={() => { const self = members.find((m) => m.id === me); if (self) remove(self); }} style={{ marginTop: 28 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  emoji: { fontSize: 58, textAlign: 'center' },
  name: { color: C.text, fontSize: 26, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  invite: { alignItems: 'center', backgroundColor: C.card, borderRadius: 22, borderWidth: 1.5, borderColor: C.violet, padding: 18, marginTop: 18 },
  code: { color: C.text, fontSize: 32, fontWeight: '900', letterSpacing: 5, marginVertical: 10 },
  muted: { color: C.muted, lineHeight: 20 },
  member: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.cardOn, alignItems: 'center', justifyContent: 'center' },
  memberName: { color: C.text, fontSize: 16, fontWeight: '700', flex: 1 },
  error: { color: '#FF6B6B', textAlign: 'center', marginTop: 10, fontWeight: '700' },
});
