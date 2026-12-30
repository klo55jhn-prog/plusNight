import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Notice, RoundButton } from '../../components/ui';
import { VenueCard } from '../../components/VenueCard';
import { VenuePicker } from '../../components/VenuePicker';
import type { Venue } from '../../data/types';
import { useAuth } from '../../lib/auth';
import { deleteMessage, listGroups, listMembers, sendMessage, timeText, useChat, type Group, type Member } from '../../lib/groups';
import { errorText } from '../../lib/supabase';
import { C } from '../../lib/theme';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const me = session?.user.id;
  const { messages, error, loading, hasMore, refresh, loadOlder } = useChat(id);
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [members, setMembers] = useState<Member[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [picking, setPicking] = useState(false);

  const loadInfo = useCallback(() => {
    Promise.all([listGroups(), listMembers(id)])
      .then(([gs, ms]) => {
        setGroup(gs.find((g) => g.id === id) ?? null);
        setMembers(ms);
      })
      .catch(() => {});
  }, [id]);
  useFocusEffect(loadInfo);

  // Al echarte de un grupo el chat se queda vacío: se comprueba si sigues dentro.
  const empty = !loading && messages.length === 0;
  useEffect(() => {
    if (empty) loadInfo();
  }, [empty, loadInfo]);

  const people = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  // Si escribe alguien que acaba de entrar, se vuelve a pedir la lista de miembros.
  const stranger = messages.find((m) => m.user_id !== me && !people.has(m.user_id))?.user_id;
  useEffect(() => {
    if (stranger && members.length) loadInfo();
  }, [stranger]);

  async function send(venues: Venue[] | null = null) {
    const body = venues ? '' : text.trim();
    if (sending || (!body && !venues)) return;
    setSending(true);
    setSendError('');
    if (!venues) setText('');
    try {
      await sendMessage(id, body, venues);
      await refresh();
    } catch (e) {
      if (!venues) setText((t) => t || body); // no se pierde lo escrito
      setSendError(errorText(e as Error));
    }
    setSending(false);
  }

  const askDelete = (messageId: string) =>
    Alert.alert('¿Borrar este mensaje?', 'Se borrará para todo el grupo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => deleteMessage(messageId).then(refresh).catch((e) => setSendError(errorText(e))) },
    ]);

  if (group === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Notice emoji="🚪" title="Ya no estás en este grupo" action="Volver a Grupos" onAction={() => router.dismissTo('/groups')} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <RoundButton icon="chevron-back" label="Volver" onPress={() => (router.canGoBack() ? router.back() : router.replace('/groups'))} />
        <Pressable style={s.headTexts} onPress={() => router.push({ pathname: '/group/info', params: { id } })} accessibilityLabel="Información del grupo">
          <Text style={s.title} numberOfLines={1}>{group ? `${group.emoji} ${group.name}` : ' '}</Text>
          <Text style={s.sub} numberOfLines={1}>{members.length ? members.map((m) => (m.id === me ? 'Tú' : m.name || 'Sin nombre')).join(', ') : ' '}</Text>
        </Pressable>
        <RoundButton icon="person-add" label="Invitar" color={C.pink} onPress={() => router.push({ pathname: '/group/info', params: { id } })} />
      </View>

      {messages.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {loading ? <Notice loading title="Abriendo el chat…" />
            : error ? <Notice emoji="📡" title="No he podido abrir el chat" text={errorText(error)} action="Reintentar" onAction={refresh} />
            : <Notice emoji="👋" title="Rompe el hielo" text="Escribe algo o manda un sitio con el botón 📍." />}
        </View>
      ) : (
        <FlatList
          inverted data={messages} keyExtractor={(m) => m.id} style={{ flex: 1 }} contentContainerStyle={{ padding: 14 }}
          keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" onEndReached={loadOlder} onEndReachedThreshold={0.4}
          ListFooterComponent={hasMore ? <ActivityIndicator color={C.pink} style={{ margin: 12 }} /> : undefined}
          renderItem={({ item: m, index }) => {
            const mine = m.user_id === me;
            const who = people.get(m.user_id);
            const newAuthor = messages[index + 1]?.user_id !== m.user_id;
            return (
              <View style={[s.line, mine && { alignItems: 'flex-end' }, newAuthor && { marginTop: 10 }]}>
                {!mine && newAuthor ? <Text style={s.author}>{who?.avatar ?? '👤'} {who?.name || (who ? 'Sin nombre' : 'Ya no está')}</Text> : null}
                <Pressable onLongPress={mine ? () => askDelete(m.id) : undefined} style={[s.bubble, mine && s.mine, m.venues && s.wide]}>
                  {m.body ? <Text style={s.text}>{m.body}</Text> : null}
                  {m.venues?.map((v) => <View key={v.id} style={{ marginTop: m.body ? 8 : 0, marginBottom: -4 }}><VenueCard venue={v} compact /></View>)}
                  <Text style={[s.time, mine && { color: '#E3D6FF' }]}>{timeText(m.created_at)}</Text>
                </Pressable>
              </View>
            );
          }}
        />
      )}

      {sendError ? <Text style={s.error}>{sendError}</Text> : null}
      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <RoundButton icon="location" label="Mandar un sitio" color={C.pink} onPress={() => setPicking(true)} />
        <TextInput
          style={s.input} value={text} onChangeText={setText} placeholder="Escribe al grupo…" placeholderTextColor={C.muted}
          keyboardAppearance="dark" multiline maxLength={1000} accessibilityLabel="Mensaje"
        />
        <RoundButton icon="send" label="Enviar" color={text.trim() ? '#1B0520' : C.muted} onPress={() => send()} style={text.trim() ? { backgroundColor: C.pink } : undefined} />
      </View>
      <VenuePicker visible={picking} onClose={() => setPicking(false)} onPick={(v) => { setPicking(false); send([v]); }} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: '#0E0820' },
  headTexts: { flex: 1, minWidth: 0 },
  title: { color: C.text, fontSize: 18, fontWeight: '900' },
  sub: { color: C.muted, fontSize: 13, marginTop: 1 },
  line: { marginBottom: 4, alignItems: 'flex-start' },
  author: { color: C.muted, fontSize: 13, fontWeight: '700', marginBottom: 3, marginLeft: 6 },
  bubble: { maxWidth: '82%', backgroundColor: C.cardOn, borderRadius: 18, borderBottomLeftRadius: 5, paddingHorizontal: 13, paddingVertical: 9 },
  mine: { backgroundColor: '#6B3FE0', borderBottomLeftRadius: 18, borderBottomRightRadius: 5 },
  wide: { width: '82%' },
  text: { color: C.text, fontSize: 16, lineHeight: 21 },
  time: { color: C.muted, fontSize: 11, alignSelf: 'flex-end', marginTop: 3 },
  error: { color: '#FF6B6B', textAlign: 'center', padding: 8, fontWeight: '700' },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: '#0E0820' },
  input: { flex: 1, minWidth: 0, minHeight: 44, maxHeight: 120, borderRadius: 22, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, color: C.text, fontSize: 16, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11 },
});
