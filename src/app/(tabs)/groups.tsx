import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableScale } from '../../components/Anim';
import { AuthForm } from '../../components/AuthForm';
import { Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { Button, Night, Notice } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { createGroup, joinGroup, listGroups, timeText, type Group } from '../../lib/groups';
import { errorText } from '../../lib/supabase';
import { C } from '../../lib/theme';

const EMOJIS = ['🪩', '🍻', '🎉', '💃', '🔥', '🌴', '🎸', '👯', '🦄', '🚀'];

export default function GroupsScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<'crear' | 'unirme' | null>(null);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    try {
      setGroups(await listGroups());
      setError('');
    } catch (e) {
      setError(errorText(e as Error));
    }
  }, []);

  const userId = session?.user.id;
  useFocusEffect(useCallback(() => {
    if (!userId) return setGroups(null);
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [userId, load]));

  const show = (which: 'crear' | 'unirme') => {
    setFormError('');
    setName('');
    setCode('');
    setSheet(which);
  };

  async function submit() {
    if (busy) return;
    if (sheet === 'crear' ? !name.trim() : !code.trim()) return setFormError(sheet === 'crear' ? 'Ponle un nombre al grupo.' : 'Escribe el código.');
    setBusy(true);
    setFormError('');
    try {
      const id = sheet === 'crear' ? await createGroup(name, emoji) : await joinGroup(code);
      const created = sheet === 'crear';
      setSheet(null);
      load();
      router.push({ pathname: '/group/[id]', params: { id } });
      if (created) router.push({ pathname: '/group/info', params: { id } }); // recién creado: a invitar
    } catch (e) {
      setFormError(errorText(e as Error));
    }
    setBusy(false);
  }

  const top = { paddingTop: insets.top + 14 };
  if (!session) {
    return (
      <Night>
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[top, { padding: 20 }]}>
          <Text style={s.title}>Grupos</Text>
          <Text style={s.intro}>Crea una cuenta para montar salidas con tu gente, hablar y pasaros sitios.</Text>
          <AuthForm />
        </ScrollView>
      </Night>
    );
  }

  return (
    <Night>
      <View style={[top, { paddingHorizontal: 18 }]}>
        <Text style={s.title}>Grupos</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>
          <Button label="Crear" icon="add" onPress={() => show('crear')} style={{ flex: 1 }} />
          <Button label="Tengo código" icon="key" kind="line" onPress={() => show('unirme')} style={{ flex: 1.3 }} />
        </View>
        {error && groups ? <Text style={s.error}>{error}</Text> : null}
      </View>
      <FlatList
        data={groups ?? []} keyExtractor={(g) => g.id} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.pink} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListEmptyComponent={
          error ? <Notice emoji="📡" title="No he podido cargar tus grupos" text={error} action="Reintentar" onAction={load} />
            : groups === null ? <Notice loading title="Cargando…" />
            : <Notice emoji="👯" title="Todavía no tienes grupos" text="Crea uno para la próxima salida e invita a tus amigos con un código." />
        }
        renderItem={({ item: g }) => (
          <PressableScale label={g.name} style={s.group} onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })}>
            <View style={s.emoji}><Text style={{ fontSize: 26 }}>{g.emoji}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={s.name} numberOfLines={1}>{g.name}</Text>
                {g.last_at ? <Text style={s.time}>{timeText(g.last_at)}</Text> : null}
              </View>
              <Text style={s.last} numberOfLines={1}>
                {g.last_at
                  ? `${g.last_author || 'Alguien'}: ${g.last_body ? g.last_body.replace(/\s+/g, ' ') : `📍 ${g.last_venue}`}`
                  : `${g.member_count} ${g.member_count === 1 ? 'persona' : 'personas'} · Di hola 👋`}
              </Text>
            </View>
          </PressableScale>
        )}
      />
      <Sheet visible={sheet !== null} title={sheet === 'unirme' ? 'Unirme con código' : 'Nuevo grupo'} onClose={() => setSheet(null)}>
        {sheet === 'unirme' ? (
          <Field label="Código de invitación" value={code} onChangeText={setCode} placeholder="Ej.: K7PQ2XNA" autoCapitalize="characters" autoCorrect={false} maxLength={12} onSubmitEditing={submit} style={s.code} />
        ) : (
          <>
            <Field label="Nombre del grupo" value={name} onChangeText={setName} placeholder="Ej.: Finde en Madrid" maxLength={40} onSubmitEditing={submit} />
            <View style={s.emojis}>
              {EMOJIS.map((e) => (
                <PressableScale key={e} onPress={() => setEmoji(e)} label={`Icono ${e}`} style={[s.pick, e === emoji && s.pickOn]}><Text style={{ fontSize: 22 }}>{e}</Text></PressableScale>
              ))}
            </View>
          </>
        )}
        {formError ? <Text style={s.error}>{formError}</Text> : null}
        <Button label={sheet === 'unirme' ? 'Entrar en el grupo' : 'Crear grupo'} onPress={submit} busy={busy} style={{ marginTop: 16 }} />
      </Sheet>
    </Night>
  );
}

const s = StyleSheet.create({
  title: { color: C.text, fontSize: 34, fontWeight: '900' },
  intro: { color: C.muted, fontSize: 16, lineHeight: 22, marginTop: 6 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: 'rgba(26,16,41,0.92)', borderWidth: 1, borderColor: C.border, marginBottom: 10 },
  emoji: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.cardOn, alignItems: 'center', justifyContent: 'center' },
  name: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  time: { color: C.muted, fontSize: 12 },
  last: { color: C.muted, marginTop: 3 },
  error: { color: '#FF6B6B', fontWeight: '700', textAlign: 'center', marginTop: 12 },
  code: { fontSize: 24, fontWeight: '900', letterSpacing: 4, textAlign: 'center' },
  emojis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  pick: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border },
  pickOn: { borderColor: C.pink, backgroundColor: C.cardOn },
});
